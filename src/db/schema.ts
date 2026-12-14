import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * USE PLAYER — server side telemetry + caches.
 * Media itself never leaves the device: files are opened in place through the
 * File System Access API. Only diagnosis records and link metadata are synced.
 */

export const diagnostics = pgTable(
  "diagnostics",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 16 }).notNull(),
    category: varchar("category", { length: 32 }).notNull(),
    severity: varchar("severity", { length: 16 }).notNull().default("error"),
    title: text("title").notNull(),
    message: text("message"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    sessionId: varchar("session_id", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("diagnostics_code_idx").on(table.code)],
);

export const linkCache = pgTable("link_cache", {
  url: text("url").primaryKey(),
  platform: varchar("platform", { length: 32 }).notNull(),
  title: text("title"),
  author: text("author"),
  thumbnail: text("thumbnail"),
  duration: integer("duration"),
  kind: varchar("kind", { length: 16 }),
  formats: jsonb("formats").$type<Record<string, unknown>[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiTelemetry = pgTable("ai_telemetry", {
  id: serial("id").primaryKey(),
  prompt: text("prompt").notNull(),
  intent: varchar("intent", { length: 64 }),
  confidence: integer("confidence"),
  thinking: jsonb("thinking").$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
