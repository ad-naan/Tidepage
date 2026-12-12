import "server-only";
import { and, eq, inArray, lte, asc, desc } from "drizzle-orm";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { getDb, type Database } from "@/server/db/client";
import {
  conflictError,
  notFoundError,
  validationError,
} from "@/server/http/errors";
import { listPublishedCollection } from "@/modules/content/server/managed-collections";
import {
  productsTable as products,
  productReleasesTable as releases,
} from "../infrastructure/schema";
import {
  productInputSchema,
  productReleaseSchema,
  productSlugSchema,
  releaseInputSchema,
  selectRelease,
  compareVersions,
  visibilitySchema,
  type Product,
  type ManagedProduct,
  type ManagedRelease,
  type UpdateQuery,
} from "../domain/models";
import { validatePackages } from "./packages";

function toRelease(row: typeof releases.$inferSelect) {
  return productReleaseSchema.parse({
    ...row,
    releasedAt: row.releasedAt.toISOString(),
    minimumVersion: row.minimumVersion ?? undefined,
  });
}
function managedRelease(row: typeof releases.$inferSelect): ManagedRelease {
  const release = {
    ...toRelease(row),
    visibility: visibilitySchema.parse(row.visibility),
  };
  return {
    ...release,
    revision: createHash("sha256")
      .update(JSON.stringify(release))
      .digest("hex"),
  };
}
const publicVersion = () =>
  and(
    eq(releases.visibility, "published"),
    lte(releases.releasedAt, new Date()),
  );

export async function listManagedProducts(
  db: Database = getDb(),
): Promise<ManagedProduct[]> {
  const [rows, versions] = await Promise.all([
    db.select().from(products).orderBy(asc(products.name)),
    db.select().from(releases).orderBy(desc(releases.createdAt)),
  ]);
  return rows.map((row) => ({
    ...productInputSchema.parse(row),
    releases: versions
      .filter((item) => item.productSlug === row.slug)
      .map(managedRelease),
  }));
}
export async function listProductsForProjects(
  projects: Array<{ id: string }>,
  db: Database = getDb(),
): Promise<Product[]> {
  if (!projects.length) return [];
  const rows = await db
    .select({ product: products, release: releases })
    .from(products)
    .innerJoin(releases, eq(products.slug, releases.productSlug))
    .where(
      and(
        inArray(
          products.projectId,
          projects.map((p) => p.id),
        ),
        eq(products.visibility, "published"),
        publicVersion(),
      ),
    )
    .orderBy(asc(products.name), desc(releases.releasedAt));
  const bySlug = new Map<string, Product>();
  for (const { product, release } of rows) {
    const { slug, name, summary, projectId } = product;
    const item: Product = bySlug.get(slug) ?? {
      slug,
      name,
      summary,
      projectId,
      releases: [],
    };
    item.releases.push(toRelease(release));
    bySlug.set(slug, item);
  }
  for (const item of bySlug.values())
    item.releases.sort((a, b) => compareVersions(b.version, a.version));
  return [...bySlug.values()];
}
export async function getProductUpdate(
  slug: string,
  input: UpdateQuery,
  db: Database = getDb(),
) {
  const productSlug = productSlugSchema.parse(slug);
  const rows = await db
    .select({ product: products, release: releases })
    .from(products)
    .leftJoin(
      releases,
      and(
        eq(products.slug, releases.productSlug),
        eq(releases.channel, input.channel),
        publicVersion(),
      ),
    )
    .where(
      and(eq(products.slug, productSlug), eq(products.visibility, "published")),
    )
    .orderBy(desc(releases.releasedAt));
  if (!rows.length) return null;
  const { name, summary } = rows[0].product;
  const result = selectRelease(
    rows.flatMap((row) => (row.release ? [toRelease(row.release)] : [])),
    input,
  );
  return {
    product: { slug: productSlug, name, summary },
    updateAvailable: !!result,
    checkedVersion: input.currentVersion ?? null,
    release: result?.release ?? null,
    asset: result?.asset ?? null,
  };
}
export async function upsertProduct(input: unknown, db: Database = getDb()) {
  const data = productInputSchema
    .extend({ createOnly: z.boolean().optional() })
    .parse(input);
  const { createOnly, ...value } = data;
  const projects = await listPublishedCollection("projects", db);
  if (!projects.some((row) => row.id === value.projectId))
    throw validationError();
  const insert = db.insert(products).values(value);
  const [saved] = await (
    createOnly
      ? insert.onConflictDoNothing()
      : insert.onConflictDoUpdate({
          target: products.slug,
          set: { ...value, updatedAt: new Date() },
          setWhere: eq(products.projectId, value.projectId),
        })
  ).returning();
  if (!saved) throw conflictError();
  return value;
}
const editSchema = z.object({
  id: z.string().min(1),
  revision: z.string().min(1),
});
export async function saveRelease(
  slug: string,
  raw: unknown,
  edit: boolean,
  db: Database = getDb(),
) {
  const productSlug = productSlugSchema.parse(slug);
  const target = edit ? editSchema.parse(raw) : null;
  const data = releaseInputSchema.parse(raw);
  await validatePackages(data.assets);
  return db.transaction(async (tx) => {
    const [product] = await tx
      .select()
      .from(products)
      .where(eq(products.slug, productSlug))
      .for("update");
    if (!product) throw notFoundError();
    const existing = await tx
      .select()
      .from(releases)
      .where(eq(releases.productSlug, productSlug));
    const previous = existing.find((row) => row.id === target?.id);
    if (
      target &&
      (!previous || managedRelease(previous).revision !== target.revision)
    )
      throw conflictError();
    if (
      existing.some(
        (row) =>
          row.id !== target?.id &&
          row.channel === data.channel &&
          compareVersions(row.version, data.version) === 0,
      )
    )
      throw conflictError();
    const newlyPublished =
      data.visibility === "published" && previous?.visibility !== "published";
    const value = {
      ...data,
      productSlug,
      minimumVersion: data.minimumVersion ?? null,
      releasedAt: data.releasedAt
        ? new Date(data.releasedAt)
        : newlyPublished
          ? new Date()
          : (previous?.releasedAt ?? new Date()),
    };
    const [row] = previous
      ? await tx
          .update(releases)
          .set(value)
          .where(eq(releases.id, previous.id))
          .returning()
      : await tx
          .insert(releases)
          .values({ ...value, id: randomUUID() })
          .returning();
    return managedRelease(row);
  });
}
