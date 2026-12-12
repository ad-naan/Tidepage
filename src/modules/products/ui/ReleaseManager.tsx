"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, PackagePlus, Plus, Pencil, ExternalLink } from "lucide-react";
import { PageHeader } from "@/shared/ui/page-header/PageHeader";
import { Button, IconButton } from "@/shared/ui/button/Button";
import { Dialog } from "@/shared/ui/dialog/Dialog";
import { Field } from "@/shared/ui/field/Field";
import { Input } from "@/shared/ui/field/Input";
import { Select, type SelectOption } from "@/shared/ui/select/Select";
import { DateTime } from "@/shared/ui/typography/DateTime";
import { PencilLine } from "@/shared/ui/drawing/CoastalMarks";
import { Link } from "@/shared/i18n/navigation";
import { useNotice } from "@/shared/ui/feedback/NoticeProvider";
import { apiSend, ApiClientError } from "@/shared/http/client";
import {
  productSlugSchema,
  type ManagedProduct,
  type ManagedRelease,
} from "../domain/models";
import { ReleaseEditor } from "./ReleaseEditor";
import styles from "./ReleaseManager.module.css";

export function ReleaseManager({
  initial,
  projects,
  origin,
}: {
  initial: ManagedProduct[];
  projects: SelectOption<string>[];
  origin: string;
}) {
  const t = useTranslations("admin.releases");
  const p = useTranslations("projects.products");
  const { notify } = useNotice();
  const [items, setItems] = useState(initial);
  const [selected, setSelected] = useState(initial[0]?.slug);
  const [editing, setEditing] = useState<ManagedRelease | "new" | null>(null);
  const [adding, setAdding] = useState(false);
  const [projectId, setProjectId] = useState(projects[0]?.value ?? "");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const product = items.find((item) => item.slug === selected);
  const endpoint = `${origin}/api/v1/updates/${selected}`;
  function choose(id: string) {
    setProjectId(id);
    setSlug(
      projects
        .find((project) => project.value === id)
        ?.label.toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80) ?? "",
    );
    setError("");
  }
  async function add() {
    const project = projects.find((item) => item.value === projectId);
    if (!project || !productSlugSchema.safeParse(slug).success) {
      setError(t("slugHint"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const created = await apiSend<Omit<ManagedProduct, "releases">>(
        "/api/v1/products",
        "POST",
        { projectId, slug, name: project.label, createOnly: true },
      );
      setItems((current) => [...current, { ...created, releases: [] }]);
      setSelected(created.slug);
      setAdding(false);
    } catch (reason) {
      setError(
        reason instanceof ApiClientError && reason.status === 409
          ? t("taken")
          : t("failed"),
      );
    } finally {
      setBusy(false);
    }
  }
  function saved(release: ManagedRelease) {
    setItems((current) =>
      current.map((item) =>
        item.slug === selected
          ? {
              ...item,
              releases: [
                release,
                ...item.releases.filter((row) => row.id !== release.id),
              ],
            }
          : item,
      ),
    );
    setEditing(null);
    notify({ title: t("saved"), tone: "success" });
  }
  return (
    <div className={styles.manager}>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button
            variant="quiet"
            disabled={!projects.length}
            onClick={() => {
              choose(projects[0].value);
              setAdding(true);
            }}
          >
            <PackagePlus size={15} />
            {t("connect")}
          </Button>
        }
      />
      {!product ? (
        <p className={styles.empty}>
          {projects.length ? t("empty") : t("first")}{" "}
          <Link href="/admin/projects">{t("projects")}</Link>
        </p>
      ) : (
        <>
          <div className={styles.row}>
            <Select
              label={t("product")}
              value={product.slug}
              options={items.map((item) => ({
                value: item.slug,
                label: `${item.name} · ${item.slug}`,
              }))}
              onValueChange={setSelected}
            />
            <Link
              href={`/projects?open=${encodeURIComponent(product.projectId)}`}
              target="_blank"
            >
              {t("visit")} <ExternalLink size={13} />
            </Link>
            <Button variant="primary" onClick={() => setEditing("new")}>
              <Plus size={15} />
              {t("new")}
            </Button>
          </div>
          <div className={styles.endpoint}>
            <Field
              id="endpoint"
              label={t("endpoint")}
              description={t("endpointHint")}
            >
              <Input
                readOnly
                value={endpoint}
                onFocus={(event) => event.target.select()}
              />
            </Field>
            <IconButton
              variant="quiet"
              title={t("copy")}
              aria-label={t("copy")}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(endpoint);
                  notify({ title: t("copied"), tone: "success" });
                } catch {
                  notify({ title: t("manual"), tone: "error" });
                }
              }}
            >
              <Copy size={16} />
            </IconButton>
          </div>
          {product.visibility === "draft" && (
            <Button
              variant="quiet"
              busy={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const { releases, ...fields } = product;
                  await apiSend("/api/v1/products", "POST", {
                    ...fields,
                    visibility: "published",
                  });
                  setItems((current) =>
                    current.map((item) =>
                      item.slug === selected
                        ? { ...item, visibility: "published" }
                        : item,
                    ),
                  );
                } catch {
                  notify({ title: t("failed"), tone: "error" });
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("enable")}
            </Button>
          )}
          <PencilLine />
          {!product.releases.length && (
            <p className={styles.empty}>{t("noVersions")}</p>
          )}
          {product.releases.map((release) => (
            <article className={styles.version} key={release.id}>
              <div>
                <h3>{release.version}</h3>
                <small>
                  {p(release.channel)} · {t(release.visibility)} ·{" "}
                  {t("count", { count: release.assets.length })}
                </small>
              </div>
              <p>{release.notes[0]}</p>
              <DateTime value={release.releasedAt} mode="datetime" />
              <Button
                variant="quiet"
                size="sm"
                onClick={() => setEditing(release)}
              >
                <Pencil size={13} />
                {t("edit")}
              </Button>
            </article>
          ))}
          {editing && (
            <ReleaseEditor
              slug={product.slug}
              initial={editing === "new" ? undefined : editing}
              onSave={saved}
              onClose={() => setEditing(null)}
            />
          )}
        </>
      )}
      {adding && (
        <Dialog
          title={t("connect")}
          dismissible={!busy}
          onClose={() => setAdding(false)}
        >
          <div className={styles.form}>
            <Field id="work" label={t("project")}>
              <Select
                disabled={busy}
                value={projectId}
                options={projects}
                label={t("project")}
                onValueChange={choose}
              />
            </Field>
            <Field id="slug" label={t("slug")} description={t("slugHint")}>
              <Input
                disabled={busy}
                value={slug}
                maxLength={80}
                onChange={(e) => setSlug(e.target.value)}
              />
            </Field>
            {error && <p role="alert">{error}</p>}
            <Button
              variant="primary"
              busy={busy}
              disabled={busy}
              onClick={() => void add()}
            >
              {t("connect")}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
