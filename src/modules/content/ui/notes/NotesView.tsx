"use client";
import { DateTime } from "@/shared/ui/typography/DateTime";
import { useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { listItemMotion } from "@/shared/lib/motion";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/shared/i18n/navigation";
import { TagFilter } from "@/modules/content/ui/tags/TagFilter";
import {
  tagLabel,
  taggedUrl,
  type ContentTag,
} from "@/modules/content/domain/tags";
import { ArrowUpRight, Bookmark, Images } from "lucide-react";
import { PencilFrame, SketchLabel } from "@/shared/ui/drawing/CoastalMarks";
import { ContentHeading } from "@/modules/content/ui/layout/ContentHeading";
import type { Note, NoteListEntry } from "@/modules/content/domain/models";
import { Button } from "@/shared/ui/button/Button";
import { ProgressiveList } from "@/shared/ui/loading/ProgressiveList";
import { ImageFrame } from "@/shared/ui/image/MediaImage";
import { NoteReader } from "./NoteReader";
import {
  EngagementProvider,
  useEngagement,
} from "@/modules/engagement/ui/EngagementProvider";
import {
  EngagementStatus,
  InteractionButton,
} from "@/modules/engagement/ui/EngagementActions";
import { targetKey } from "@/modules/engagement/domain/target";
import { useIdentity } from "@/modules/identity/ui/IdentityProvider";
import styles from "./NotesView.module.css";

export function NotesView({
  notes,
  initialNote = null,
  tags,
  authorAvatar,
}: {
  notes: NoteListEntry[];
  initialNote?: Note | null;
  tags: ContentTag[];
  authorAvatar: string;
}) {
  return (
    <EngagementProvider
      targets={notes.map((note) => ({ type: "note", id: note.id }))}
    >
      <NotesContent
        notes={notes}
        initialNote={initialNote}
        tags={tags}
        authorAvatar={authorAvatar}
      />
    </EngagementProvider>
  );
}
function NotesContent({
  notes,
  initialNote,
  tags,
  authorAvatar,
}: {
  notes: NoteListEntry[];
  initialNote: Note | null;
  tags: ContentTag[];
  authorAvatar: string;
}) {
  const reduced = useReducedMotion();
  const t = useTranslations("notes");
  const format = useFormatter();
  const { states, loading, error } = useEngagement();
  const { principal, openLogin } = useIdentity();
  const [onlySaved, setOnlySaved] = useState(false);
  const [selected, setSelected] = useState<Note | NoteListEntry | null>(
    initialNote,
  );
  const isSaved = (id: string) =>
    states[targetKey({ type: "note", id })]?.saved;
  const visible = notes.filter((note) => !onlySaved || isSaved(note.id));
  return (
    <div className={`inner-page ${styles.notes}`}>
      <ContentHeading
        room="notes"
        title={t("title")}
        description={t("description")}
      />
      <div className={styles.toolbar}>
        <div className={styles.toolbarHeader}>
          <SketchLabel kind="leaf">{t("year")}</SketchLabel>
          <Button
            className={styles.filter}
            variant="quiet"
            size="sm"
            disabled={loading || error}
            onClick={() => {
              if (!principal) {
                openLogin();
                return;
              }
              setOnlySaved((value) => !value);
            }}
            aria-pressed={onlySaved}
          >
            <Bookmark size={15} aria-hidden="true" />
            {onlySaved
              ? t("all")
              : loading || error
                ? t("savedFilter")
                : t("saved", {
                    count: notes.filter((note) => isSaved(note.id)).length,
                  })}
          </Button>
        </div>
        <TagFilter kind="notes" tags={tags} />
      </div>
      <EngagementStatus />
      <ProgressiveList
        key={String(onlySaved)}
        items={visible}
        as="ul"
        className={styles.timeline}
      >
        {(note, index) => {
          const month = note.publishedOn.slice(0, 7);
          const startsMonth =
            month !== visible[index - 1]?.publishedOn.slice(0, 7);
          const paragraphs = note.text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
          const excerpt = paragraphs.slice(0, 2);
          const hasLead = excerpt.length === 2 && excerpt[0].length <= 64;
          return (
            <motion.li
              key={note.id}
              id={`note-${note.id}`}
              {...listItemMotion(index, reduced)}
              className={styles.entry}
              data-starts-month={startsMonth}
            >
              {startsMonth && (
                <h2 className={styles.month}>
                  {format.dateTime(new Date(`${month}-15T12:00:00Z`), {
                    year: "numeric",
                    month: "long",
                  })}
                </h2>
              )}
              <article className={styles.row}>
                <div className={styles.meta}>
                  <span id={`note-date-${note.id}`}>
                    <DateTime value={note.publishedOn} />
                  </span>
                  {note.mood && (
                    <span className={styles.mood}>{note.mood}</span>
                  )}
                </div>
                <div className={styles.story}>
                  <div className={styles.content} data-photo={!!note.cover}>
                    {!!excerpt.length && (
                      <div className={styles.preview} data-has-lead={hasLead}>
                        {excerpt.map((paragraph, paragraphIndex) => (
                          <p key={paragraphIndex} className={styles.paragraph}>
                            {paragraph}
                            {paragraphIndex === excerpt.length - 1 &&
                            (note.truncated ||
                              paragraphs.length > excerpt.length)
                              ? "…"
                              : ""}
                          </p>
                        ))}
                      </div>
                    )}
                    {note.cover && (
                      <figure
                        className={styles.cover}
                        style={
                          note.cover.dimensions
                            ? ({
                                "--photo-ratio":
                                  note.cover.dimensions.width /
                                  note.cover.dimensions.height,
                              } as CSSProperties)
                            : undefined
                        }
                      >
                        <PencilFrame kind="note" />
                        <ImageFrame
                          src={note.cover.assetId}
                          alt={note.cover.alt}
                          loading="lazy"
                          className={styles.photo}
                          fit="contain"
                          sizes="(max-width: 342px) 82vw, 272px"
                        />
                        {note.imageCount > 1 && (
                          <span
                            className={styles.imageCount}
                            aria-hidden="true"
                          >
                            <Images size={13} />
                            {note.imageCount}
                          </span>
                        )}
                      </figure>
                    )}
                  </div>
                  <footer className={styles.entryFooter}>
                    {note.tag && (
                      <Link
                        href={taggedUrl("notes", note.tag)}
                        className={styles.tag}
                      >
                        #{tagLabel(note.tag)}
                      </Link>
                    )}
                    <div className={styles.actions}>
                      <Button
                        className={styles.readMore}
                        pressEffect={false}
                        onClick={() => setSelected(note)}
                        aria-haspopup="dialog"
                        aria-labelledby={`note-read-${note.id} note-date-${note.id}`}
                      >
                        <span id={`note-read-${note.id}`}>{t("readMore")}</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </Button>
                      <InteractionButton
                        target={{ type: "note", id: note.id }}
                        kind="save"
                        iconOnly
                      />
                    </div>
                  </footer>
                </div>
              </article>
            </motion.li>
          );
        }}
      </ProgressiveList>
      {!visible.length && (!onlySaved || (!loading && !error)) && (
        <div className={styles.empty}>
          <Bookmark size={24} aria-hidden="true" />
          <p>{t(onlySaved ? "empty" : "noNotes")}</p>
          {onlySaved && (
            <Button variant="quiet" onClick={() => setOnlySaved(false)}>
              {t("all")}
            </Button>
          )}
        </div>
      )}
      {!!visible.length && (
        <p className={styles.end}>
          <SketchLabel kind="tide">{t("end")}</SketchLabel>
        </p>
      )}
      {selected && (
        <NoteReader
          key={selected.id}
          note={selected}
          authorAvatar={authorAvatar}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
