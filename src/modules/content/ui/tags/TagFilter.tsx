"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Search, Tags } from "lucide-react";
import { Link } from "@/shared/i18n/navigation";
import { Input } from "@/shared/ui/field/Input";
import {
  tagKey,
  tagLabel,
  type ContentTag,
} from "@/modules/content/domain/tags";
import styles from "./Tags.module.css";

export function TagFilter({
  kind,
  tags,
}: {
  kind: "articles" | "notes";
  tags: ContentTag[];
}) {
  const t = useTranslations("tags");
  const params = useSearchParams();
  const selectedLabel = tagLabel(params.get("tag") ?? "");
  const selected = tagKey(selectedLabel);
  const [query, setQuery] = useState("");
  const term = tagKey(query);
  const options =
    selected && !tags.some((tag) => tag.key === selected)
      ? [...tags, { key: selected, label: selectedLabel, count: 0 }]
      : tags;
  const matches = options.filter((tag) => tag.key.includes(term));
  function url(tag: string) {
    const next = new URLSearchParams(params.toString());
    if (tag) next.set("tag", tag);
    else next.delete("tag");
    next.delete("page");
    next.delete("open");
    return `/${kind}${next.size ? `?${next}` : ""}`;
  }
  if (!options.length) return null;
  return (
    <nav className={styles.filter} aria-label={t("filter")}>
      <span className={styles.indexLabel}>
        <Tags size={15} aria-hidden="true" />
        {t("label")}
      </span>
      {options.length > 12 && (
        <label className={styles.search}>
          <Search size={13} aria-hidden="true" />
          <Input
            appearance="bare"
            aria-label={t("search")}
            placeholder={t("search")}
            maxLength={80}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      <div className={styles.choices}>
        <Link
          href={url("")}
          scroll={false}
          prefetch={false}
          className={styles.choice}
          aria-current={!selected ? "true" : undefined}
          onClick={() => setQuery("")}
        >
          {t("all")}
        </Link>
        {matches.map((tag) => (
          <Link
            key={tag.key}
            href={url(tag.key)}
            scroll={false}
            prefetch={false}
            className={styles.choice}
            aria-current={selected === tag.key ? "true" : undefined}
          >
            <span className={styles.name}>
              <span aria-hidden="true">#</span>
              {tag.label}
            </span>
            <small>{tag.count}</small>
          </Link>
        ))}
        {!matches.length && (
          <span className={styles.noMatch} role="status">
            {t("empty")}
          </span>
        )}
      </div>
    </nav>
  );
}
