import { z } from "zod";
import { safeWebUrl } from "@/shared/contracts/rich-text";

export const productSlugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const productPlatformSchema = z.enum([
  "windows",
  "macos",
  "linux",
  "android",
  "ios",
  "universal",
]);
export const productArchitectureSchema = z.enum(["x64", "arm64", "universal"]);
export const releaseChannelSchema = z.enum(["stable", "beta", "nightly"]);
export const releaseAssetKindSchema = z.enum([
  "installer",
  "update",
  "archive",
]);
export const visibilitySchema = z.enum(["draft", "published"]);
export const versionSchema = z
  .string()
  .trim()
  .max(64)
  .regex(
    /^v?\d+(?:\.\d+){0,3}(?:-[0-9a-z-]+(?:\.[0-9a-z-]+)*)?(?:\+[0-9a-z-]+(?:\.[0-9a-z-]+)*)?$/i,
  );
export const maxPackageBytes = 512 * 1024 * 1024;
export const filenameSchema = z
  .string()
  .trim()
  .min(1)
  .max(240)
  .regex(/^[^\\/\x00-\x1f\x7f]+$/)
  .refine((name) => name !== "." && name !== "..");
export const checksumSchema = z.string().regex(/^[a-f0-9]{64}$/i);
export const packagePrefix = "/api/v1/packages/";
export function packageUrl(hash: string, filename: string) {
  return `${packagePrefix}${hash}/${encodeURIComponent(filename)}`;
}
export const productAssetSchema = z
  .object({
    id: z.string().min(1).max(100),
    platform: productPlatformSchema,
    architecture: productArchitectureSchema,
    kind: releaseAssetKindSchema,
    filename: filenameSchema,
    url: z
      .string()
      .trim()
      .max(2048)
      .pipe(z.union([safeWebUrl, z.string().regex(/^\/(?!\/)[^\\\s]+$/)])),
    bytes: z.number().int().nonnegative(),
    sha256: checksumSchema.optional(),
    source: z.string().trim().max(60).optional(),
    fromVersion: versionSchema.optional(),
  })
  .refine((asset) => !asset.fromVersion || asset.kind === "update");
export const productReleaseSchema = z.object({
  id: z.string().min(1),
  productSlug: productSlugSchema,
  version: versionSchema,
  channel: releaseChannelSchema,
  notes: z.array(z.string().trim().min(1).max(500)).max(80),
  assets: z
    .array(productAssetSchema)
    .max(40)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
    ),
  releasedAt: z.iso.datetime(),
  minimumVersion: versionSchema.optional(),
  mandatory: z.boolean(),
});
export const productSchema = z.object({
  slug: productSlugSchema,
  projectId: z.string().min(1).max(120),
  name: z.string().trim().min(1).max(200),
  summary: z.string().trim().max(5000),
  releases: z.array(productReleaseSchema),
});
export const productInputSchema = productSchema
  .omit({ releases: true })
  .extend({
    summary: z.string().trim().max(5000).default(""),
    visibility: visibilitySchema.default("published"),
  });
export const releaseInputSchema = productReleaseSchema
  .omit({ id: true, productSlug: true, releasedAt: true })
  .extend({
    releasedAt: z.iso.datetime({ offset: true }).optional(),
    visibility: visibilitySchema.default("published"),
  })
  .refine(
    (item) =>
      !item.minimumVersion ||
      compareVersions(item.minimumVersion, item.version) <= 0,
  )
  .refine((item) =>
    item.assets.every(
      (asset) =>
        !asset.fromVersion ||
        compareVersions(asset.fromVersion, item.version) < 0,
    ),
  )
  .refine(
    (item) =>
      item.visibility === "draft" ||
      item.assets.length > 0 ||
      item.notes.length > 0,
  );
export type ProductPlatform = z.infer<typeof productPlatformSchema>;
export type ProductArchitecture = z.infer<typeof productArchitectureSchema>;
export type ReleaseChannel = z.infer<typeof releaseChannelSchema>;
export type ReleaseAsset = z.infer<typeof productAssetSchema>;
export type ProductRelease = z.infer<typeof productReleaseSchema>;
export type Product = z.infer<typeof productSchema>;
export type ManagedRelease = ProductRelease & {
  visibility: z.infer<typeof visibilitySchema>;
  revision: string;
};
export type ManagedProduct = z.infer<typeof productInputSchema> & {
  releases: ManagedRelease[];
};

function versionParts(value: string) {
  const [core, pre] = value.replace(/^v/i, "").split("+")[0].split(/-(.*)/);
  return { numbers: core.split("."), pre: pre?.split(".") };
}
function comparePart(a: string, b: string) {
  if (a === b) return 0;
  const numericA = /^\d+$/.test(a),
    numericB = /^\d+$/.test(b);
  if (numericA && numericB) return Math.sign(Number(BigInt(a) - BigInt(b)));
  if (numericA !== numericB) return numericA ? -1 : 1;
  return a > b ? 1 : -1;
}
export function compareVersions(left: string, right: string) {
  const a = versionParts(left),
    b = versionParts(right);
  for (let i = 0; i < 4; i++) {
    const result = comparePart(a.numbers[i] ?? "0", b.numbers[i] ?? "0");
    if (result) return result;
  }
  if (!a.pre || !b.pre) return Number(!!b.pre) - Number(!!a.pre);
  for (let i = 0; i < Math.min(a.pre.length, b.pre.length); i++) {
    const result = comparePart(a.pre[i], b.pre[i]);
    if (result) return result;
  }
  return Math.sign(a.pre.length - b.pre.length);
}
export type UpdateQuery = {
  currentVersion?: string;
  channel: ReleaseChannel;
  platform?: ProductPlatform;
  architecture?: ProductArchitecture;
};
export function selectRelease(releases: ProductRelease[], input: UpdateQuery) {
  const { currentVersion, channel, platform, architecture } = input;
  const candidates = releases
    .filter(
      (row) =>
        row.channel === channel &&
        (!currentVersion || compareVersions(row.version, currentVersion) > 0),
    )
    .sort((a, b) => compareVersions(b.version, a.version));
  for (const release of candidates) {
    const belowMinimum = !!(
      currentVersion &&
      release.minimumVersion &&
      compareVersions(currentVersion, release.minimumVersion) < 0
    );
    const assets = release.assets.filter(
      (item) =>
        (!platform ||
          item.platform === platform ||
          item.platform === "universal") &&
        (!architecture ||
          item.architecture === architecture ||
          item.architecture === "universal") &&
        (item.kind !== "update" ||
          (currentVersion &&
            !belowMinimum &&
            (!item.fromVersion || item.fromVersion === currentVersion))),
    );
    if (!assets.length) continue;
    function score(item: ReleaseAsset) {
      const type =
        item.kind === "update" ? 4 : item.kind === "installer" ? 2 : 0;
      return (
        type +
        Number(item.platform === platform) * 8 +
        Number(item.architecture === architecture) * 16 +
        Number(!!item.fromVersion)
      );
    }
    assets.sort((a, b) => score(b) - score(a));
    return {
      release: {
        ...release,
        mandatory: release.mandatory,
        assets,
      },
      asset: assets[0],
    };
  }
  return null;
}
