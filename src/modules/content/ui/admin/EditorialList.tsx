"use client";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { FilterTabs } from "@/shared/ui/filter-tabs/FilterTabs";
import { Input } from "@/shared/ui/field/Input";
import { Button } from "@/shared/ui/button/Button";
import styles from "./admin.module.css";

const filters = ["all", "draft", "published", "trash"] as const;
type Status = Exclude<(typeof filters)[number], "all">;
const pageSize = 12;

export function EditorialList<T>({
  items,
  statusOf,
  searchText,
  children,
  hidden,
}: {
  items: T[];
  statusOf: (item: T) => Status;
  searchText: (item: T) => string;
  children: (item: T) => ReactNode;
  hidden?: boolean;
}) {
  const t = useTranslations("admin.editorialList");
  const [view, setView] = useState<(typeof filters)[number]>("all");
  const [query, setQuery] = useState("");
  const [requestedPage, setPage] = useState(1);
  if (hidden) return null;
  const term = query.trim().toLocaleLowerCase();
  const counts = { all: 0, draft: 0, published: 0, trash: 0 };
  const filtered = items.filter((item) => {
    if (term && !searchText(item).toLocaleLowerCase().includes(term))
      return false;
    const status = statusOf(item);
    counts[status]++;
    if (status !== "trash") counts.all++;
    return view === "all" ? status !== "trash" : status === view;
  });
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.min(requestedPage, pages) || 1;
  return (
    <>
      <Input
        aria-label={t("search")}
        placeholder={t("search")}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(1);
        }}
      />
      <FilterTabs
        label={t("status")}
        value={view}
        options={filters.map((value) => ({
          value,
          label: t(value),
          count: counts[value],
        }))}
        onChange={(next) => {
          setView(next);
          setPage(1);
        }}
      />
      {filtered.length ? (
        <ul className={styles.list}>
          {filtered.slice((page - 1) * pageSize, page * pageSize).map(children)}
        </ul>
      ) : (
        <p className={styles.empty}>{t("empty")}</p>
      )}
      {pages > 1 && (
        <nav className={styles.pagination} aria-label={t("pagination")}>
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            {t("previous")}
          </Button>
          <span aria-live="polite">{t("page", { page, pages })}</span>
          <Button disabled={page === pages} onClick={() => setPage(page + 1)}>
            {t("next")}
          </Button>
        </nav>
      )}
    </>
  );
}
