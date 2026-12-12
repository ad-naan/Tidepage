"use client";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Brush, Check, RefreshCw, Sparkles } from "lucide-react";
import {
  coverPalettes,
  coverScenes,
  coverPlanSchema,
  type CoverPlan,
} from "@/modules/media/domain/cover";
import type { ImageAsset } from "@/modules/media/domain/assets";
import { apiSend, ApiClientError } from "@/shared/http/client";
import { Button } from "@/shared/ui/button/Button";
import { Dialog } from "@/shared/ui/dialog/Dialog";
import { Field } from "@/shared/ui/field/Field";
import { Textarea } from "@/shared/ui/field/Textarea";
import { Input } from "@/shared/ui/field/Input";
import { FilterTabs } from "@/shared/ui/filter-tabs/FilterTabs";
import { useNotice } from "@/shared/ui/feedback/NoticeProvider";
import { imageUploader } from "./media-client";
import { drawCover, type Scene } from "./draw-cover";
import styles from "./CoverStudio.module.css";

export function CoverStudio({
  title = "",
  onClose,
  onApply,
}: {
  title?: string;
  onClose: () => void;
  onApply: (asset: ImageAsset, alt: string) => void;
}) {
  const t = useTranslations("admin.coverStudio");
  const locale = useLocale();
  const { notify } = useNotice();
  const [prompt, setPrompt] = useState(title.slice(0, 600));
  const [scene, setScene] = useState<Scene>(
    /cli|终端/i.test(title) ? "terminal" : "editor",
  );
  const [palette, setPalette] = useState<CoverPlan["palette"]>("sunset");
  const [plan, setPlan] = useState<CoverPlan>();
  const [seed, setSeed] = useState(49);
  const [alt, setAlt] = useState(t(scene));
  const [busy, setBusy] = useState<"ai" | "upload" | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    let active = true;
    setReady(false);
    void drawCover(
      scene,
      palette,
      scene === "custom" && !!plan?.flip,
      seed,
      plan,
    )
      .then((canvas) => {
        if (!active || !preview.current) return;
        const context = preview.current.getContext("2d")!;
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(canvas, 0, 0);
        setReady(true);
      })
      .catch(() => {
        if (active) setError(t("failed"));
      });
    return () => {
      active = false;
    };
  }, [scene, palette, seed, plan, t]);
  async function run(action: "ai" | "upload") {
    const task = new AbortController();
    controller.current = task;
    setError("");
    setBusy(action);
    try {
      if (action === "ai") {
        const next = coverPlanSchema.parse(
          await apiSend(
            "/api/v1/ai/cover",
            "POST",
            { prompt, locale },
            { signal: task.signal, timeoutMs: 65000 },
          ),
        );
        if (task.signal.aborted) return;
        setPlan(next);
        setScene("custom");
        setPalette(next.palette);
        setAlt(next.alt);
      } else {
        const canvas = preview.current!;
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/webp", 0.87),
        );
        if (!blob) throw new Error("encoding");
        const file = new File(
          [blob],
          `cover-${scene}.${blob.type === "image/png" ? "png" : "webp"}`,
          { type: blob.type },
        );
        const asset = await imageUploader.upload(file, {
          signal: task.signal,
          onProgress: () => {},
        });
        if (!task.signal.aborted) {
          notify({ title: t("saved"), tone: "success" });
          onApply(asset, alt.trim());
        }
      }
    } catch (reason) {
      if (!task.signal.aborted)
        setError(
          reason instanceof ApiClientError && reason.status === 429
            ? t("quota")
            : reason instanceof ApiClientError && reason.message
              ? reason.message
              : t("failed"),
        );
    } finally {
      if (!task.signal.aborted) setBusy(null);
    }
  }
  return (
    <Dialog
      title={t("title")}
      wide
      onClose={onClose}
      dismissible={busy !== "upload"}
    >
      <div className={styles.studio}>
        <canvas
          ref={preview}
          className={styles.canvas}
          width={1560}
          height={780}
          aria-label={alt}
          role="img"
        />
        <div className={styles.controls}>
          <FilterTabs
            label={t("scene")}
            busy={!!busy}
            value={scene}
            options={[...coverScenes, ...(plan ? ["custom" as const] : [])].map(
              (value) => ({ value, label: t(value) }),
            )}
            onChange={(value) => {
              setScene(value);
              setAlt(value === "custom" && plan ? plan.alt : t(value));
            }}
          />
          <div className={styles.row}>
            {coverPalettes.map((value) => (
              <Button
                key={value}
                disabled={!!busy}
                title={t(value)}
                aria-label={t(value)}
                aria-pressed={palette === value}
                className={styles.swatch}
                data-palette={value}
                onClick={() => setPalette(value)}
              >
                {palette === value && <Check size={15} />}
              </Button>
            ))}
            <Button
              variant="quiet"
              size="sm"
              disabled={!!busy}
              onClick={() => setSeed((current) => current + 1)}
            >
              <RefreshCw size={13} />
              {t("redraw")}
            </Button>
          </div>
          <Field id="cover-idea" label={t("idea")} description={t("sent")}>
            <Textarea
              rows={3}
              value={prompt}
              disabled={!!busy}
              placeholder={t("placeholder")}
              maxLength={600}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </Field>
          <Button
            variant="quiet"
            busy={busy === "ai"}
            disabled={!!busy || !prompt.trim()}
            onClick={() => void run("ai")}
          >
            <Sparkles size={14} />
            {t("generate")}
          </Button>
          <Field id="cover-alt" label={t("alt")}>
            <Input
              value={alt}
              maxLength={250}
              disabled={!!busy}
              onChange={(e) => setAlt(e.target.value)}
            />
          </Field>
          {error && <p role="alert">{error}</p>}
          <Button
            variant="primary"
            busy={busy === "upload"}
            disabled={!!busy || !ready || !alt.trim()}
            onClick={() => void run("upload")}
          >
            <Brush size={14} />
            {t("apply")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
