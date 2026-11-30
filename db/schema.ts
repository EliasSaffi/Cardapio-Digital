import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export const establishments = sqliteTable("establishments", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  ownerUserId: text("owner_user_id"),
  config: text("config").notNull(),
  revision: integer("revision").notNull().default(1),
});
export const members = sqliteTable(
  "members",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id")
      .notNull()
      .references(() => establishments.id),
    userId: text("user_id"),
    email: text("email").notNull(),
    role: text("role").notNull(),
  },
  (t) => [
    uniqueIndex("members_tenant_email").on(t.tenantId, t.email),
    index("members_user").on(t.userId),
  ],
);
export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => establishments.id),
  parentId: text("parent_id"),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("coffee"),
  sort: integer("sort").notNull().default(0),
  active: integer("active").notNull().default(1),
});
export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => establishments.id),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id),
  data: text("data").notNull(),
  available: integer("available").notNull().default(1),
  sort: integer("sort").notNull().default(0),
});
export const tables = sqliteTable("dining_tables", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => establishments.id),
  name: text("name").notNull(),
  token: text("token").notNull().unique(),
  active: integer("active").notNull().default(1),
});
export const calls = sqliteTable(
  "calls",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id")
      .notNull()
      .references(() => establishments.id),
    tableId: text("table_id")
      .notNull()
      .references(() => tables.id),
    kind: text("kind").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("calls_tenant_time").on(t.tenantId, t.createdAt),
    uniqueIndex("calls_pending_unique")
      .on(t.tenantId, t.tableId, t.kind)
      .where(sql`status = 'pending'`),
  ],
);
export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id")
      .notNull()
      .references(() => establishments.id),
    tableId: text("table_id")
      .notNull()
      .references(() => tables.id),
    items: text("items").notNull(),
    total: integer("total").notNull(),
    notes: text("notes").notNull(),
    status: text("status").notNull().default("new"),
    createdAt: text("created_at").notNull(),
    requestId: text("request_id").notNull().unique(),
  },
  (t) => [index("orders_tenant_time").on(t.tenantId, t.createdAt)],
);
export const audit = sqliteTable(
  "audit",
  {
    id: text("id").primaryKey(),
    tenantId: text("tenant_id")
      .notNull()
      .references(() => establishments.id),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("audit_tenant_time").on(t.tenantId, t.createdAt)],
);
