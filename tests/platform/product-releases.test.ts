import assert from "node:assert/strict";
import { test } from "node:test";
import { createContentTestStore } from "../fixtures/content";
import type { Database } from "../../src/server/db/client";
import { projectsTable } from "../../src/modules/content/infrastructure/schema";
import {
  compareVersions,
  productAssetSchema,
  selectRelease,
  type ProductRelease,
} from "../../src/modules/products/domain/models";
import {
  upsertProduct,
  saveRelease,
  getProductUpdate,
  listProductsForProjects,
} from "../../src/modules/products/server";

const full = productAssetSchema.parse({
  id: "win",
  platform: "windows",
  architecture: "x64",
  kind: "installer",
  url: "https://example.org/app.exe",
  bytes: 42,
  filename: "app.exe",
});
const release: ProductRelease = {
  id: "one",
  productSlug: "tool",
  channel: "stable",
  version: "1.10.0",
  releasedAt: "2025-12-01T00:00:00.000Z",
  assets: [
    full,
    { ...full, id: "delta", kind: "update", fromVersion: "1.9.0" },
  ],
  notes: ["Changes"],
  mandatory: false,
};
const query = {
  channel: "stable",
  currentVersion: "1.9.0",
  platform: "windows",
  architecture: "x64",
} as const;

test("updates select the newest compatible target and only apply deltas to a matching base", () => {
  assert.equal(compareVersions("1.2.0-beta.11", "1.2.0-beta.2"), 1);
  assert.equal(compareVersions("1.2.0", "1.2.0-rc.4"), 1);
  assert.equal(compareVersions("v1.2.0+12", "1.2"), 0);
  const entries = [
    { ...release, version: "3.0.0", channel: "beta" as const },
    {
      ...release,
      version: "2.0.0",
      assets: [{ ...full, platform: "macos" as const }],
    },
    release,
  ];
  assert.equal(selectRelease(entries, query)?.asset.id, "delta");
  assert.equal(
    selectRelease(entries, { ...query, currentVersion: "1.8.0" })?.asset.id,
    "win",
  );
  assert.equal(
    selectRelease(entries, { ...query, currentVersion: "1.10.0" }),
    null,
  );
  assert.equal(
    selectRelease(entries, { ...query, architecture: "arm64" }),
    null,
  );
  assert.equal(
    selectRelease([{ ...release, minimumVersion: "1.9.5" }], query)?.asset.id,
    "win",
  );
  for (const url of [
    "javascript:alert(0)",
    "//invalid.example",
    "/\\invalid.example",
    "https://user:secret@example.org",
  ])
    assert.equal(productAssetSchema.safeParse({ ...full, url }).success, false);
});

test("publication and withdrawal control the portfolio and update feed together", async (t) => {
  const fixture = await createContentTestStore();
  t.after(() => fixture.close());
  const db = fixture.db as unknown as Database;
  await fixture.db.insert(projectsTable).values({
    id: "demo",
    name: "Tool",
    category: "product",
    subtitle: "",
    status: "",
    description: "",
    color: "sand",
    sketch: "boat",
    visibility: "published",
    publishedAt: new Date("2025-01-01"),
  });
  await upsertProduct({ slug: "tool", name: "Tool", projectId: "demo" }, db);
  const draft = await saveRelease(
    "tool",
    { ...release, visibility: "draft" },
    false,
    db,
  );
  assert.equal(
    (await getProductUpdate("tool", query, db))?.updateAvailable,
    false,
  );
  const visible = await saveRelease(
    "tool",
    { ...draft, visibility: "published" },
    true,
    db,
  );
  assert.equal(
    (await listProductsForProjects([{ id: "demo" }], db))[0].releases[0]
      .version,
    release.version,
  );
  assert.equal((await getProductUpdate("tool", query, db))?.asset?.id, "delta");
  await assert.rejects(saveRelease("tool", draft, true, db), { status: 409 });
  await assert.rejects(
    saveRelease("tool", { ...release, version: "v1.10" }, false, db),
    { status: 409 },
  );
  await saveRelease("tool", { ...visible, visibility: "draft" }, true, db);
  await saveRelease(
    "tool",
    { ...release, version: "2.0.0", releasedAt: "2099-01-01T00:00:00Z" },
    false,
    db,
  );
  assert.deepEqual(await listProductsForProjects([{ id: "demo" }], db), []);
  assert.equal(
    (await getProductUpdate("tool", query, db))?.updateAvailable,
    false,
  );
});
