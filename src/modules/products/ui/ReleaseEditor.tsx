"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2, Save, Send, Undo2 } from "lucide-react";
import { Button, IconButton } from "@/shared/ui/button/Button";
import { Dialog } from "@/shared/ui/dialog/Dialog";
import { Field } from "@/shared/ui/field/Field";
import { Input } from "@/shared/ui/field/Input";
import { Textarea } from "@/shared/ui/field/Textarea";
import { Select } from "@/shared/ui/select/Select";
import { UploadField } from "@/shared/ui/field/UploadField";
import { UnsavedChangesGuard } from "@/shared/ui/navigation/UnsavedChangesGuard";
import { apiSend, ApiClientError } from "@/shared/http/client";
import {
  releaseChannelSchema,
  productPlatformSchema,
  productArchitectureSchema,
  releaseAssetKindSchema,
  releaseInputSchema,
  maxPackageBytes,
  packagePrefix,
  type ManagedRelease,
  type ReleaseAsset,
  type ReleaseChannel,
} from "../domain/models";
import styles from "./ReleaseManager.module.css";

export function ReleaseEditor({
  slug,
  initial,
  onSave,
  onClose,
}: {
  slug: string;
  initial?: ManagedRelease;
  onSave: (release: ManagedRelease) => void;
  onClose: () => void;
}) {
  const t = useTranslations("admin.releases");
  const p = useTranslations("projects.products");
  const [version, setVersion] = useState(initial?.version ?? "");
  const [channel, setChannel] = useState<ReleaseChannel>(
    initial?.channel ?? "stable",
  );
  const [notes, setNotes] = useState(initial?.notes.join("\n") ?? "");
  const [mandatory, setMandatory] = useState(initial?.mandatory ?? false);
  const [minimum, setMinimum] = useState(initial?.minimumVersion ?? "");
  const [assets, setAssets] = useState(initial?.assets ?? []);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  function change(id: string, patch: Partial<ReleaseAsset>) {
    setDirty(true);
    setAssets((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }
  async function upload(id: string, file: File) {
    if (!file.size || file.size > maxPackageBytes) {
      setError(t("sizeError"));
      return;
    }
    const controller = new AbortController();
    task.current = controller;
    setBusy(id);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/packages?${new URLSearchParams({ filename: file.name })}`,
        { method: "POST", body: file, signal: controller.signal },
      );
      if (!response.ok) throw new Error("upload");
      const { data } = await response.json();
      change(id, data);
    } catch {
      if (!controller.signal.aborted) setError(t("uploadError"));
    } finally {
      setBusy("");
    }
  }
  async function save(visibility: "draft" | "published") {
    const result = releaseInputSchema.safeParse({
      version,
      channel,
      mandatory,
      minimumVersion: minimum.trim() || undefined,
      notes: notes
        .split("\n")
        .map((note) => note.trim())
        .filter(Boolean),
      assets,
      visibility,
    });
    if (!result.success) {
      setError(t("invalid"));
      return;
    }
    setBusy(visibility);
    setError("");
    try {
      const saved = await apiSend<ManagedRelease>(
        `/api/v1/products/${slug}/releases`,
        initial ? "PUT" : "POST",
        { ...result.data, id: initial?.id, revision: initial?.revision },
      );
      onSave(saved);
    } catch (reason) {
      setError(
        reason instanceof ApiClientError && reason.status === 409
          ? t("conflict")
          : reason instanceof ApiClientError
            ? reason.message
            : t("failed"),
      );
    } finally {
      setBusy("");
    }
  }
  return (
    <Dialog
      wide
      title={initial ? t("edit") : t("new")}
      dismissible={!busy}
      onClose={onClose}
      footer={
        <div className={styles.footer}>
          {error && <p role="alert">{error}</p>}
          <Button
            variant="quiet"
            disabled={!!busy}
            busy={busy === "draft"}
            onClick={() => void save("draft")}
          >
            {initial?.visibility === "published" ? (
              <>
                <Undo2 size={15} />
                {t("withdraw")}
              </>
            ) : (
              <>
                <Save size={15} />
                {t("saveDraft")}
              </>
            )}
          </Button>
          <Button
            variant="primary"
            disabled={!!busy}
            busy={busy === "published"}
            onClick={() => void save("published")}
          >
            <Send size={15} />
            {initial?.visibility === "published" ? t("update") : t("publish")}
          </Button>
        </div>
      }
    >
      <UnsavedChangesGuard dirty={dirty} />
      <div className={styles.form} onChange={() => setDirty(true)}>
        <div className={styles.grid}>
          <Field id="version" label={t("version")}>
            <Input
              disabled={!!busy}
              placeholder={t("example")}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </Field>
          <Field id="channel" label={t("channel")}>
            <Select
              disabled={!!busy}
              label={t("channel")}
              value={channel}
              options={releaseChannelSchema.options.map((value) => ({
                value,
                label: p(value),
              }))}
              onValueChange={(value) => {
                setDirty(true);
                setChannel(value);
              }}
            />
          </Field>
          <Field id="minimum" label={t("minimum")}>
            <Input
              disabled={!!busy}
              value={minimum}
              onChange={(e) => setMinimum(e.target.value)}
            />
          </Field>
          <label className={styles.toggle}>
            <Input
              type="checkbox"
              appearance="bare"
              disabled={!!busy}
              checked={mandatory}
              onChange={(e) => setMandatory(e.target.checked)}
            />
            {t("mandatory")}
          </label>
        </div>
        <Field id="release-notes" label={t("notes")}>
          <Textarea
            disabled={!!busy}
            rows={4}
            value={notes}
            placeholder={t("notesHint")}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <div className={styles.row}>
          <h3>{t("packages")}</h3>
          <Button
            variant="quiet"
            size="sm"
            disabled={!!busy || assets.length >= 40}
            onClick={() => {
              setDirty(true);
              setAssets([
                ...assets,
                {
                  id: crypto.randomUUID(),
                  platform: "windows",
                  architecture: "x64",
                  kind: "installer",
                  filename: "",
                  url: "",
                  bytes: 0,
                },
              ]);
            }}
          >
            <Plus size={14} />
            {t("add")}
          </Button>
        </div>
        {assets.map((asset) => {
          const edit = (patch: Partial<ReleaseAsset>) =>
            change(asset.id, patch);
          const local = asset.url.startsWith(packagePrefix);
          return (
            <div key={asset.id} className={styles.asset}>
              <div className={styles.row}>
                <UploadField
                  label={t("upload")}
                  disabled={!!busy}
                  onFiles={(files) => void upload(asset.id, files[0])}
                />
                {busy === asset.id ? (
                  <Button onClick={() => task.current?.abort()}>
                    {t("cancelUpload")}
                  </Button>
                ) : (
                  <small>
                    {local
                      ? t("stored", { size: asset.bytes })
                      : t("uploadHint")}
                  </small>
                )}
                <IconButton
                  title={t("remove")}
                  aria-label={t("remove")}
                  disabled={!!busy}
                  onClick={() => {
                    setAssets(assets.filter((item) => item.id !== asset.id));
                    setDirty(true);
                  }}
                >
                  <Trash2 size={16} />
                </IconButton>
              </div>
              <div className={styles.grid}>
                <Field id={`os-${asset.id}`} label={t("platform")}>
                  <Select
                    disabled={!!busy}
                    label={t("platform")}
                    value={asset.platform}
                    options={productPlatformSchema.options.map((value) => ({
                      value,
                      label: p(`platforms.${value}`),
                    }))}
                    onValueChange={(platform) => edit({ platform })}
                  />
                </Field>
                <Field id={`arch-${asset.id}`} label={t("arch")}>
                  <Select
                    disabled={!!busy}
                    label={t("arch")}
                    value={asset.architecture}
                    options={productArchitectureSchema.options.map((value) => ({
                      value,
                      label: value,
                    }))}
                    onValueChange={(architecture) => edit({ architecture })}
                  />
                </Field>
                <Field id={`kind-${asset.id}`} label={t("kind")}>
                  <Select
                    disabled={!!busy}
                    label={t("kind")}
                    value={asset.kind}
                    options={releaseAssetKindSchema.options.map((value) => ({
                      value,
                      label: p(value),
                    }))}
                    onValueChange={(kind) =>
                      edit({ kind, fromVersion: undefined })
                    }
                  />
                </Field>
                <Field id={`source-${asset.id}`} label={t("source")}>
                  <Input
                    disabled={!!busy}
                    value={asset.source ?? ""}
                    maxLength={60}
                    onChange={(e) => edit({ source: e.target.value })}
                  />
                </Field>
                {asset.kind === "update" && (
                  <Field id={`from-${asset.id}`} label={t("from")}>
                    <Input
                      disabled={!!busy}
                      value={asset.fromVersion ?? ""}
                      onChange={(e) =>
                        edit({ fromVersion: e.target.value || undefined })
                      }
                    />
                  </Field>
                )}
                <Field id={`name-${asset.id}`} label={t("filename")}>
                  <Input
                    disabled={!!busy || local}
                    value={asset.filename}
                    onChange={(e) => edit({ filename: e.target.value })}
                  />
                </Field>
                {!local && (
                  <Field id={`size-${asset.id}`} label={t("bytes")}>
                    <Input
                      type="number"
                      min={0}
                      disabled={!!busy}
                      value={asset.bytes || ""}
                      onChange={(e) => edit({ bytes: Number(e.target.value) })}
                    />
                  </Field>
                )}
              </div>
              <Field id={`href-${asset.id}`} label={t("url")}>
                <Input
                  disabled={!!busy}
                  value={asset.url}
                  onChange={(e) =>
                    edit({
                      url: e.target.value,
                      ...(local ? { sha256: undefined, bytes: 0 } : {}),
                    })
                  }
                />
              </Field>
              <Field id={`hash-${asset.id}`} label={t("sha")}>
                <Input
                  disabled={!!busy || local}
                  value={asset.sha256 ?? ""}
                  onChange={(e) =>
                    edit({ sha256: e.target.value.trim() || undefined })
                  }
                />
              </Field>
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}
