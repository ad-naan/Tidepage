import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { createWriteStream, createReadStream } from "node:fs";
import { mkdir, rename, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { and, eq, lte, sql } from "drizzle-orm";
import { getDb, type Database } from "@/server/db/client";
import { getEnv } from "@/server/config/env";
import { AppError, notFoundError, validationError } from "@/server/http/errors";
import {
  checksumSchema,
  filenameSchema,
  maxPackageBytes,
  packagePrefix,
  packageUrl,
  type ReleaseAsset,
} from "../domain/models";
import {
  productsTable as products,
  productReleasesTable as releases,
} from "../infrastructure/schema";

const root = () =>
  join(/* turbopackIgnore: true */ getEnv().UPLOAD_DIR, "packages");
export async function storePackage(request: Request, dir = root()) {
  const filename = filenameSchema.parse(
    new URL(request.url).searchParams.get("filename"),
  );
  const length = Number(request.headers.get("content-length"));
  if (!request.body || !Number.isSafeInteger(length) || length < 1)
    throw validationError();
  if (length > maxPackageBytes) throw new AppError("BODY_TOO_LARGE", "", 413);
  await mkdir(dir, { recursive: true });
  const temp = join(/* turbopackIgnore: true */ dir, randomUUID() + ".part");
  const digest = createHash("sha256");
  let bytes = 0;
  const meter = new Transform({
    transform(chunk, _encoding, done) {
      bytes += chunk.length;
      if (bytes > length) return done(validationError());
      digest.update(chunk);
      done(null, chunk);
    },
  });
  try {
    await pipeline(
      Readable.fromWeb(
        request.body as import("node:stream/web").ReadableStream<Uint8Array>,
      ),
      meter,
      createWriteStream(temp, { flags: "wx" }),
      { signal: request.signal },
    );
    if (bytes !== length) throw validationError();
    const sha256 = digest.digest("hex");
    await rename(temp, join(/* turbopackIgnore: true */ dir, sha256));
    return { filename, bytes, sha256, url: packageUrl(sha256, filename) };
  } finally {
    await unlink(temp).catch(() => {});
  }
}
export async function validatePackages(assets: ReleaseAsset[], dir?: string) {
  for (const asset of assets) {
    if (!asset.url.startsWith(packagePrefix)) continue;
    if (!asset.sha256 || asset.url !== packageUrl(asset.sha256, asset.filename))
      throw validationError();
    const file = await stat(
      join(/* turbopackIgnore: true */ dir ?? root(), asset.sha256),
    ).catch(() => null);
    if (!file?.isFile() || file.size !== asset.bytes) throw validationError();
  }
}
export async function downloadPackage(
  hash: string,
  name: string,
  db: Database = getDb(),
  dir = root(),
) {
  const sha256 = checksumSchema.parse(hash),
    filename = filenameSchema.parse(name);
  const url = packageUrl(sha256, filename);
  const [visible] = await db
    .select({ id: releases.id })
    .from(releases)
    .innerJoin(products, eq(products.slug, releases.productSlug))
    .where(
      and(
        eq(products.visibility, "published"),
        eq(releases.visibility, "published"),
        lte(releases.releasedAt, new Date()),
        sql`${releases.assets} @> ${JSON.stringify([{ sha256, url, filename }])}::jsonb`,
      ),
    )
    .limit(1);
  if (!visible) throw notFoundError();
  const path = join(/* turbopackIgnore: true */ dir, sha256);
  const file = await stat(path).catch(() => null);
  if (!file?.isFile()) throw notFoundError();
  const stream = Readable.toWeb(
    createReadStream(path),
  ) as ReadableStream<Uint8Array>;
  return new Response(stream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(file.size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}`,
    },
  });
}
