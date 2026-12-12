import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  ReleaseAsset,
  ReleaseChannel,
} from "@/modules/products/domain/models";

export const productsTable = pgTable(
  "products",
  {
    slug: text("slug").primaryKey(),
    projectId: text("project_id").notNull(),
    name: text("name").notNull(),
    summary: text("summary").notNull().default(""),
    visibility: text("visibility").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("products_project_idx").on(table.projectId),
    index("products_visibility_idx").on(table.visibility),
  ],
);

export const productReleasesTable = pgTable(
  "product_releases",
  {
    id: text("id").primaryKey(),
    productSlug: text("product_slug")
      .notNull()
      .references(() => productsTable.slug, { onDelete: "cascade" }),
    version: text("version").notNull(),
    channel: text("channel")
      .$type<ReleaseChannel>()
      .notNull()
      .default("stable"),
    notes: jsonb("notes")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    assets: jsonb("assets")
      .$type<ReleaseAsset[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    releasedAt: timestamp("released_at", { withTimezone: true }).notNull(),
    minimumVersion: text("minimum_version"),
    mandatory: boolean("mandatory").notNull().default(false),
    visibility: text("visibility").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("product_releases_version_idx").on(
      table.productSlug,
      table.version,
      table.channel,
    ),
    index("product_releases_lookup_idx").on(
      table.productSlug,
      table.channel,
      table.visibility,
      table.releasedAt,
    ),
  ],
);
