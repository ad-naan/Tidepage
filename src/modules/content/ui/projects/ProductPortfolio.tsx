"use client";

import { ChevronDown, Download, History, Tag, FileDown } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  packagePrefix,
  type Product,
  type ProductRelease,
  type ReleaseAsset,
} from "@/modules/products/domain/models";
import { DateTime } from "@/shared/ui/typography/DateTime";
import { Anchor } from "@/shared/ui/link/Anchor";
import { Disclosure } from "@/shared/ui/disclosure/Disclosure";
import { PencilLine } from "@/shared/ui/drawing/CoastalMarks";
import styles from "./ProductPortfolio.module.css";

function PackageFile({ asset }: { asset: ReleaseAsset }) {
  const t = useTranslations("projects.products");
  const format = useFormatter();
  const size =
    asset.bytes >= 1048576
      ? format.number(asset.bytes / 1048576, {
          style: "unit",
          unit: "megabyte",
          maximumFractionDigits: 1,
        })
      : t("size", { size: asset.bytes });
  return (
    <div className={styles.file}>
      <Anchor
        className={styles.link}
        href={asset.url}
        download={asset.filename}
        data-link-preview="off"
      >
        <FileDown size={22} aria-hidden="true" />
        <span>
          <strong>
            {t(`platforms.${asset.platform}`)} {asset.architecture} ·{" "}
            {t(asset.kind)}
            {asset.fromVersion && (
              <> · {t("from", { version: asset.fromVersion })}</>
            )}
          </strong>
          <span className={styles.filename}>
            <span>{asset.filename}</span>
            {asset.bytes > 0 && <span>{size}</span>}
            {asset.source ? (
              <span>{asset.source}</span>
            ) : (
              asset.url.startsWith(packagePrefix) && <span>{t("hosted")}</span>
            )}
          </span>
        </span>
        <span className={styles.take}>
          <Download size={17} aria-hidden="true" />
          {t("getFile")}
        </span>
      </Anchor>
      {asset.sha256 && (
        <Disclosure className={styles.hash} summary={t("checksum")}>
          <code>{asset.sha256}</code>
        </Disclosure>
      )}
    </div>
  );
}
function Release({
  release,
  detailed,
}: {
  release: ProductRelease;
  detailed: boolean;
}) {
  const t = useTranslations("projects.products");
  const files = release.assets.map((asset) => (
    <PackageFile key={asset.id} asset={asset} />
  ));
  return (
    <div className={styles.release}>
      <div className={styles.row}>
        <strong>
          <Tag size={18} aria-hidden="true" />
          {t("version", { version: release.version })}
        </strong>
        <span>{t(release.channel)}</span>
        {release.mandatory && <span>{t("mandatory")}</span>}
        <DateTime value={release.releasedAt} />
      </div>
      {detailed && release.notes.length > 0 && (
        <ul className={styles.notes}>
          {release.notes.map((note, index) => (
            <li key={index}>{note}</li>
          ))}
        </ul>
      )}
      {files.length > 0 &&
        (detailed ? (
          <div className={styles.files}>{files}</div>
        ) : (
          <Disclosure
            className={styles.packages}
            summary={
              <span>
                <Download size={17} aria-hidden="true" />
                {t("download")}
                <ChevronDown size={16} aria-hidden="true" />
              </span>
            }
          >
            {files}
          </Disclosure>
        ))}
    </div>
  );
}
export function ProductReleaseSummary({
  product,
  detailed = false,
}: {
  product: Product;
  detailed?: boolean;
}) {
  const t = useTranslations("projects.products");
  const latest =
    product.releases.find((release) => release.channel === "stable") ??
    product.releases[0];
  if (!latest) return null;
  return (
    <section
      className={styles.summary}
      data-detail={detailed}
      aria-label={product.name}
    >
      <PencilLine kind="trail" />
      <Release release={latest} detailed={detailed} />
      {detailed && product.releases.length > 1 && (
        <Disclosure
          className={styles.history}
          summary={
            <span>
              <History size={18} aria-hidden="true" />
              {t("previous")}
              <ChevronDown size={17} aria-hidden="true" />
            </span>
          }
        >
          {product.releases
            .filter((item) => item.id !== latest.id)
            .map((item) => (
              <Release key={item.id} release={item} detailed />
            ))}
        </Disclosure>
      )}
    </section>
  );
}
