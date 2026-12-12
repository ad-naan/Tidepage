"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Github } from "lucide-react";
import { siteAssets } from "@/shared/config/assets";
import type { EditorNode } from "@/shared/contracts/rich-text";
import type { ImageDimensionsBySource } from "@/shared/contracts/image-dimensions";
import { Button } from "@/shared/ui/button/Button";
import { Dialog } from "@/shared/ui/dialog/Dialog";
import { PencilLine, SketchLabel } from "@/shared/ui/drawing/CoastalMarks";
import { FilterTabs } from "@/shared/ui/filter-tabs/FilterTabs";
import { CoastalVignette } from "@/shared/ui/illustration/CoastalVignette";
import { MediaImage } from "@/shared/ui/image/MediaImage";
import { ExternalLink } from "@/shared/ui/link/Anchor";
import { ProgressiveList } from "@/shared/ui/loading/ProgressiveList";
import type { Project } from "@/modules/content/domain/models";
import { ContentHeading } from "@/modules/content/ui/layout/ContentHeading";
import { RichText } from "@/modules/content/ui/rich-text/RichText";
import { Discussion } from "@/modules/engagement/ui/Discussion";
import { ContentEngagementActions } from "@/modules/engagement/ui/EngagementActions";
import type { Product } from "@/modules/products/domain/models";
import { ProductReleaseSummary } from "./ProductPortfolio";
import styles from "./ProjectsView.module.css";

const categories = ["product", "open-source", "experiment"] as const;
const covers = new Map([
  ["adnify", siteAssets.portfolioEditor],
  ["adnify-cli", siteAssets.portfolioTerminal],
]);

function repositoryLink(node?: EditorNode): string | undefined {
  for (const mark of node?.marks ?? []) {
    const href = mark.attrs?.href;
    if (
      mark.type === "link" &&
      typeof href === "string" &&
      /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/?$/i.test(href)
    )
      return href;
  }
  for (const child of node?.content ?? []) {
    const href = repositoryLink(child);
    if (href) return href;
  }
}

export function ProjectsView({
  projects,
  products,
  imageDimensions,
  initialId,
}: {
  projects: Project[];
  products: Product[];
  imageDimensions?: ImageDimensionsBySource;
  initialId?: string;
}) {
  const t = useTranslations("projects");
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<Project | null>(
    () => projects.find((project) => project.id === initialId) ?? null,
  );
  const visible = projects.filter(
    (project) => category === "all" || project.category === category,
  );
  const filters = categories.filter((value) =>
    projects.some((project) => project.category === value),
  );
  const showFilters =
    new Set(projects.map((project) => project.category)).size > 1 &&
    filters.length > 0;
  const releases = products.filter((product) => product.releases.length > 0);
  const detailCover =
    selected &&
    (selected.coverAssetId || covers.get(selected.name.trim().toLowerCase()));

  return (
    <div className={`inner-page ${styles.projects}`}>
      <ContentHeading
        room="projects"
        title={t("title")}
        description={t("description")}
      />
      {showFilters && (
        <FilterTabs
          value={category}
          options={["all" as const, ...filters].map((value) => ({
            value,
            label: t(value),
          }))}
          label={t("filterLabel")}
          onChange={setCategory}
        />
      )}
      <ProgressiveList
        key={category}
        items={visible}
        as="ul"
        className={styles.gallery}
      >
        {(project, index) => {
          const cover =
            project.coverAssetId ||
            covers.get(project.name.trim().toLowerCase());
          const repository = repositoryLink(project.body);
          const kind = categories.find((key) => key === project.category);
          const projectProducts = releases.filter(
            (product) => product.projectId === project.id,
          );
          return (
            <li key={project.id} className={styles.work}>
              <h2>
                <Button
                  className={styles.open}
                  aria-haspopup="dialog"
                  pressEffect={false}
                  onClick={() => setSelected(project)}
                >
                  <span className={styles.cover} aria-hidden="true">
                    {cover ? (
                      <MediaImage
                        src={cover}
                        width={1248}
                        height={624}
                        alt=""
                        loading={index < 2 ? "eager" : "lazy"}
                      />
                    ) : (
                      <CoastalVignette kind={project.sketch} />
                    )}
                  </span>
                  <span className={styles.name}>
                    {project.name}
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </span>
                </Button>
              </h2>
              <div className={styles.meta}>
                {project.status && (
                  <SketchLabel kind="wind">{project.status}</SketchLabel>
                )}
                {project.category && (
                  <span>{kind ? t(kind) : project.category}</span>
                )}
                {project.subtitle &&
                  !project.stack.includes(project.subtitle) && (
                    <span>{project.subtitle}</span>
                  )}
                {[...new Set(project.stack)].slice(0, 3).map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
              <p className={styles.description}>
                {projectProducts[0]?.summary || project.description}
              </p>
              <div className={styles.actions}>
                <Button
                  className={styles.more}
                  aria-haspopup="dialog"
                  onClick={() => setSelected(project)}
                >
                  {projectProducts.length ? t("products.history") : t("open")}
                  <PencilLine kind="fold" />
                </Button>
                {repository && (
                  <ExternalLink href={repository} className={styles.source}>
                    <Github size={15} aria-hidden="true" />
                    {t("source")}
                  </ExternalLink>
                )}
              </div>
              {projectProducts.map((product) => (
                <ProductReleaseSummary key={product.slug} product={product} />
              ))}
            </li>
          );
        }}
      </ProgressiveList>
      {!visible.length && <p className="empty-state">{t("empty")}</p>}
      {selected && (
        <Dialog
          title={selected.name}
          titleStyle="reading"
          wide
          onClose={() => setSelected(null)}
        >
          <div className={styles.detail}>
            <div className={styles.intro}>
              <div>
                <div className={styles.meta}>
                  {selected.status && (
                    <SketchLabel kind="wind">{selected.status}</SketchLabel>
                  )}
                  {[
                    ...new Set(
                      [selected.subtitle, ...selected.stack].filter(Boolean),
                    ),
                  ].map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
                <p>{selected.description}</p>
              </div>
              {detailCover && (
                <MediaImage src={detailCover} width={212} height={106} alt="" />
              )}
            </div>
            {releases
              .filter((product) => product.projectId === selected.id)
              .map((product) => (
                <ProductReleaseSummary
                  key={product.slug}
                  product={product}
                  detailed
                />
              ))}
            {selected.body && (
              <RichText
                document={selected.body}
                imageDimensions={imageDimensions}
              />
            )}
          </div>
          <ContentEngagementActions
            target={{ type: "project", id: selected.id }}
          />
          <Discussion target={{ type: "project", id: selected.id }} />
        </Dialog>
      )}
    </div>
  );
}
