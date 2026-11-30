import { z } from "zod";
import { defaultConfig, seedCategories, seedProducts } from "./seed";
import { finalPrice, inSchedule, type Product } from "./types";

// A small SQL interface also used by the isolated SQLite integration tests.
export interface SQLStatement {
  bind(...args: unknown[]): SQLStatement;
  first<T = any>(): Promise<T | null>;
  all<T = any>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface SQLDatabase {
  prepare(query: string): SQLStatement;
  batch(statements: SQLStatement[]): Promise<unknown[]>;
}
type Store = {
  id: string;
  slug: string;
  name: string;
  owner_user_id: string | null;
  config: string;
  revision: number;
};
export type APIEnv = { DB: SQLDatabase; BUCKET?: R2Bucket };
const uid = () => crypto.randomUUID();
const iso = () => new Date().toISOString();
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
class APIError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function fail(status: number, message: string): never {
  throw new APIError(status, message);
}
const q = (db: SQLDatabase, sql: string, ...args: unknown[]) =>
  db.prepare(sql).bind(...args);
const text = (max = 200) => z.string().trim().min(1).max(max);
const variantSchema = z.object({
  name: text(80),
  price: z.number().int().min(0).max(1000000),
});
const time = z.string().regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/);
const imageSchema = z
  .string()
  .max(300)
  .regex(
    /^$|^\/images\/[a-zA-Z0-9_.-]+$|^\/api\/media\/[a-zA-Z0-9_/-]+\.(png|jpg|webp)$/,
  );
const productSchema = z
  .object({
    id: z.string().max(100).optional(),
    categoryId: text(100),
    name: text(120),
    description: z.string().max(300),
    ingredients: text(2000),
    allergens: text(1000),
    tags: z.array(text(60)).max(12),
    image: imageSchema,
    variants: z.array(variantSchema).min(1).max(12),
    extras: z.array(variantSchema).max(15),
    available: z.boolean(),
    featured: z.boolean(),
    promotion: z.number().int().min(0).max(80),
    sort: z.number().int().min(0).max(9999),
    startTime: time,
    endTime: time,
    translations: z
      .record(
        z.enum(["en", "es"]),
        z.object({
          name: z.string().max(120),
          description: z.string().max(300),
          ingredients: z.string().max(2000),
          allergens: z.string().max(1000),
        }),
      )
      .optional(),
  })
  .refine((p) => Boolean(p.startTime) === Boolean(p.endTime), {
    message: "Informe início e fim do horário.",
  });
const configSchema = z.object({
  tagline: z.string().max(150),
  description: z.string().max(500),
  logo: imageSchema,
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  currency: z.literal("BRL"),
  timezone: z.string().refine((v) => {
    try {
      new Intl.DateTimeFormat("pt", { timeZone: v });
      return true;
    } catch {
      return false;
    }
  }),
  demo: z.boolean(),
  idleMinutes: z.number().int().min(0).max(120),
  languages: z
    .array(z.enum(["pt", "en", "es"]))
    .min(1)
    .max(3),
  welcomeTranslations: z
    .record(
      z.enum(["en", "es"]),
      z.object({
        description: z.string().max(500),
        tagline: z.string().max(150),
      }),
    )
    .optional(),
  features: z.object({
    calls: z.boolean(),
    bill: z.boolean(),
    cart: z.boolean(),
    extras: z.boolean(),
    notes: z.boolean(),
    suggestions: z.boolean(),
    presentation: z.boolean(),
  }),
});
async function body(req: Request) {
  const raw = await req.text();
  if (raw.length > 200000) fail(413, "Dados muito grandes.");
  try {
    return JSON.parse(raw);
  } catch {
    fail(400, "JSON inválido.");
  }
}
function identity(req: Request) {
  const userId = req.headers.get("oai-authenticated-user-id");
  const email = req.headers.get("oai-authenticated-user-email")?.toLowerCase();
  return userId && email ? { userId, email } : null;
}
export async function ensureSeed(db: SQLDatabase) {
  if (await q(db, "SELECT id FROM establishments WHERE id = ?", "demo").first())
    return;
  await db.batch([
    q(
      db,
      "INSERT OR IGNORE INTO establishments (id,slug,name,config,revision) VALUES (?,?,?,?,1)",
      "demo",
      "casa",
      "Casa & Café",
      JSON.stringify(defaultConfig),
    ),
    ...seedCategories.map((c) =>
      q(
        db,
        "INSERT OR IGNORE INTO categories (id,tenant_id,parent_id,name,icon,sort,active) VALUES (?,?,?,?,?,?,?)",
        c.id,
        "demo",
        c.parentId,
        c.name,
        c.icon,
        c.sort,
        1,
      ),
    ),
    ...seedProducts.map((p) =>
      q(
        db,
        "INSERT OR IGNORE INTO products (id,tenant_id,category_id,data,available,sort) VALUES (?,?,?,?,?,?)",
        p.id,
        "demo",
        p.categoryId,
        JSON.stringify(p),
        1,
        p.sort,
      ),
    ),
    ...[1, 2, 3, 4, 5, 6].map((n) =>
      q(
        db,
        "INSERT OR IGNORE INTO dining_tables (id,tenant_id,name,token,active) VALUES (?,?,?,?,1)",
        `demo-table-${n}`,
        "demo",
        `Mesa ${String(n).padStart(2, "0")}`,
        uid(),
      ),
    ),
  ]);
}
async function getStore(db: SQLDatabase, slug: string) {
  return (
    (await q(
      db,
      "SELECT * FROM establishments WHERE slug = ?",
      slug,
    ).first<Store>()) ?? fail(404, "Estabelecimento não encontrado.")
  );
}
async function admin(
  req: Request,
  db: SQLDatabase,
  store: Store,
  roles = ["owner", "admin", "staff"],
) {
  const user =
    identity(req) ??
    fail(401, "Entre com sua conta para acessar a administração.");
  let member = await q(
    db,
    "SELECT * FROM members WHERE tenant_id = ? AND user_id = ?",
    store.id,
    user.userId,
  ).first();
  if (!member) {
    // An invitation is tied to a verified identity at its first accepted login.
    const invite = await q(
      db,
      "SELECT * FROM members WHERE tenant_id = ? AND email = ? AND user_id IS NULL",
      store.id,
      user.email,
    ).first();
    if (invite) {
      await q(
        db,
        "UPDATE members SET user_id = ? WHERE id = ? AND user_id IS NULL",
        user.userId,
        invite.id,
      ).run();
      member = await q(
        db,
        "SELECT * FROM members WHERE id = ? AND user_id = ?",
        invite.id,
        user.userId,
      ).first();
    }
  }
  if (!member || !roles.includes(member.role))
    fail(403, "Sua conta não tem permissão para esta ação.");
  return { ...user, role: member.role };
}
function auditStatement(
  db: SQLDatabase,
  store: Store,
  actor: string,
  action: string,
) {
  return q(
    db,
    "INSERT INTO audit (id,tenant_id,actor,action,created_at) VALUES (?,?,?,?,?)",
    uid(),
    store.id,
    actor,
    action,
    iso(),
  );
}
async function change(
  db: SQLDatabase,
  store: Store,
  actor: string,
  action: string,
  statements: SQLStatement[],
) {
  await db.batch([
    ...statements,
    q(
      db,
      "UPDATE establishments SET revision = revision + 1 WHERE id = ?",
      store.id,
    ),
    auditStatement(db, store, actor, action),
  ]);
}
function readProduct(row: any): Product {
  return {
    ...JSON.parse(row.data),
    id: row.id,
    categoryId: row.category_id,
    available: Boolean(row.available),
    sort: row.sort,
  };
}
async function catalog(db: SQLDatabase, store: Store, all = false) {
  const [c, p] = await Promise.all([
    q(
      db,
      "SELECT * FROM categories WHERE tenant_id = ? ORDER BY sort,name",
      store.id,
    ).all(),
    q(
      db,
      "SELECT * FROM products WHERE tenant_id = ? ORDER BY sort,id",
      store.id,
    ).all(),
  ]);
  const categories = c.results.map((r) => ({
    id: r.id,
    parentId: r.parent_id,
    name: r.name,
    icon: r.icon,
    sort: r.sort,
    active: Boolean(r.active),
  }));
  const active = new Set(
    categories
      .filter(
        (c) =>
          c.active &&
          (!c.parentId || categories.find((p) => p.id === c.parentId)?.active),
      )
      .map((c) => c.id),
  );
  return {
    categories: all ? categories : categories.filter((c) => active.has(c.id)),
    products: p.results
      .map(readProduct)
      .filter((p) => all || active.has(p.categoryId)),
  };
}
async function tableFor(db: SQLDatabase, store: Store, token: string) {
  return (
    (await q(
      db,
      "SELECT id,name FROM dining_tables WHERE tenant_id = ? AND token = ? AND active = 1",
      store.id,
      token,
    ).first()) ??
    fail(
      400,
      "Use o QR Code da mesa para solicitar atendimento ou enviar um pedido.",
    )
  );
}
export async function handleAPI(req: Request, env: APIEnv): Promise<Response> {
  try {
    if (!env.DB) fail(503, "Banco de dados indisponível.");
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/$/, "");
    const db = env.DB;
    if (Number(req.headers.get("content-length") || 0) > 8 * 1024 * 1024)
      fail(413, "O arquivo excede 8 MB.");
    if (!["GET", "HEAD"].includes(req.method)) {
      const origin = req.headers.get("origin");
      if (!origin || origin !== url.origin)
        fail(403, "Origem da solicitação não autorizada.");
    }
    if (path.startsWith("/api/media/") && req.method === "GET") {
      const key = decodeURIComponent(path.slice("/api/media/".length));
      if (!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(key))
        fail(404, "Imagem não encontrada.");
      const obj = await env.BUCKET?.get(key);
      if (!obj) fail(404, "Imagem não encontrada.");
      return new Response(obj.body, {
        headers: {
          "Content-Type": obj.httpMetadata?.contentType || "image/png",
          "Cache-Control": "public,max-age=86400",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    await ensureSeed(db);
    const store = await getStore(db, url.searchParams.get("s") || "casa");
    if (path === "/api/manifest" && req.method === "GET") {
      const token = url.searchParams.get("mesa");
      if (token) await tableFor(db, store, token);
      return new Response(
        JSON.stringify({
          id: `/?s=${store.slug}${token ? `&mesa=${token}` : ""}`,
          name: `${store.name} — Cardápio`,
          short_name: store.name,
          lang: "pt-BR",
          start_url: `/?s=${store.slug}${token ? `&mesa=${token}` : ""}`,
          scope: "/",
          display: "standalone",
          theme_color: JSON.parse(store.config).accent,
          background_color: JSON.parse(store.config).background,
          icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
            {
              src: "/icons/maskable-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        }),
        {
          headers: {
            "Content-Type": "application/manifest+json",
            "Cache-Control": "no-store",
          },
        },
      );
    }
    if (path === "/api/menu" && req.method === "GET") {
      const result = await catalog(db, store);
      const token = url.searchParams.get("mesa");
      let table = null;
      if (token) table = await tableFor(db, store, token);
      return json({
        store: {
          id: store.id,
          slug: store.slug,
          name: store.name,
          config: JSON.parse(store.config),
          revision: store.revision,
        },
        ...result,
        table,
      });
    }
    if (path === "/api/me" && req.method === "GET") {
      const user = identity(req);
      if (!user) return json({ user: null, role: null, canClaim: false });
      let role = null;
      try {
        role = (await admin(req, db, store)).role;
      } catch (error) {
        if (!(error instanceof APIError) || error.status !== 403) throw error;
      }
      const mine = await q(
        db,
        "SELECT e.slug,e.name FROM establishments e JOIN members m ON m.tenant_id=e.id WHERE m.user_id = ?",
        user.userId,
      ).all();
      return json({
        user,
        role,
        stores: mine.results,
        canClaim: store.id === "demo" && !store.owner_user_id,
      });
    }
    if (path === "/api/setup" && req.method === "POST") {
      const user =
        identity(req) ??
        fail(401, "Entre para configurar seu estabelecimento.");
      const input = z
        .object({
          claim: z.boolean().optional(),
          name: text(100).optional(),
          slug: z
            .string()
            .regex(/^[a-z][a-z0-9-]{2,45}$/)
            .optional(),
        })
        .parse(await body(req));
      if (input.claim) {
        if (store.id !== "demo") fail(400, "Estabelecimento inválido.");
        await q(
          db,
          "UPDATE establishments SET owner_user_id = ? WHERE id = ? AND owner_user_id IS NULL",
          user.userId,
          store.id,
        ).run();
        const updated = await getStore(db, store.slug);
        if (updated.owner_user_id !== user.userId)
          fail(409, "Este estabelecimento já foi ativado por outra conta.");
        await q(
          db,
          "INSERT OR IGNORE INTO members (id,tenant_id,user_id,email,role) VALUES (?,?,?,?,?)",
          uid(),
          store.id,
          user.userId,
          user.email,
          "owner",
        ).run();
        return json({ slug: store.slug });
      }
      if (!input.name || !input.slug)
        fail(400, "Informe nome e endereço do estabelecimento.");
      if (
        await q(
          db,
          "SELECT id FROM establishments WHERE slug = ?",
          input.slug,
        ).first()
      )
        fail(409, "Este endereço já está em uso.");
      const id = uid();
      await db.batch([
        q(
          db,
          "INSERT INTO establishments (id,slug,name,owner_user_id,config,revision) VALUES (?,?,?,?,?,1)",
          id,
          input.slug,
          input.name,
          user.userId,
          JSON.stringify({ ...defaultConfig, demo: false }),
        ),
        q(
          db,
          "INSERT INTO members (id,tenant_id,user_id,email,role) VALUES (?,?,?,?,?)",
          uid(),
          id,
          user.userId,
          user.email,
          "owner",
        ),
        ...seedCategories.map((c) =>
          q(
            db,
            "INSERT INTO categories (id,tenant_id,parent_id,name,icon,sort,active) VALUES (?,?,?,?,?,?,?)",
            `${id}-${c.id}`,
            id,
            c.parentId ? `${id}-${c.parentId}` : null,
            c.name,
            c.icon,
            c.sort,
            1,
          ),
        ),
      ]);
      return json({ slug: input.slug }, 201);
    }
    if (path === "/api/service" && req.method === "POST") {
      const input = z
        .object({ token: text(100), kind: z.enum(["waiter", "bill"]) })
        .parse(await body(req));
      const config = JSON.parse(store.config);
      if (!config.features[input.kind === "waiter" ? "calls" : "bill"])
        fail(403, "Recurso desativado.");
      const table = await tableFor(db, store, input.token);
      const existing = await q(
        db,
        "SELECT id FROM calls WHERE tenant_id = ? AND table_id = ? AND kind = ? AND status = 'pending'",
        store.id,
        table.id,
        input.kind,
      ).first();
      if (existing)
        return json({
          id: existing.id,
          message:
            "Sua solicitação já está na fila. Nossa equipe vai até você.",
        });
      const count = await q(
        db,
        "SELECT COUNT(*) AS n FROM calls WHERE tenant_id = ? AND table_id = ? AND created_at > ?",
        store.id,
        table.id,
        new Date(Date.now() - 60000).toISOString(),
      ).first();
      if (count.n >= 4)
        fail(429, "Aguarde um minuto antes de solicitar novamente.");
      const id = uid();
      await q(
        db,
        "INSERT OR IGNORE INTO calls (id,tenant_id,table_id,kind,status,created_at) VALUES (?,?,?,?,?,?)",
        id,
        store.id,
        table.id,
        input.kind,
        "pending",
        iso(),
      ).run();
      const saved = await q(
        db,
        "SELECT id FROM calls WHERE tenant_id=? AND table_id=? AND kind=? AND status='pending'",
        store.id,
        table.id,
        input.kind,
      ).first();
      return json(
        {
          id: saved.id,
          message: `Solicitação enviada para ${table.name}. Nossa equipe vai até você.`,
        },
        201,
      );
    }
    if (path === "/api/orders" && req.method === "POST") {
      const input = z
        .object({
          token: text(100),
          requestId: z.string().uuid(),
          notes: z.string().max(500),
          items: z
            .array(
              z.object({
                productId: text(100),
                variant: z.number().int().min(0),
                extras: z.array(z.number().int().min(0)).max(15),
                quantity: z.number().int().min(1).max(20),
                notes: z.string().max(300),
              }),
            )
            .min(1)
            .max(30),
        })
        .parse(await body(req));
      const config = JSON.parse(store.config);
      if (!config.features.cart)
        fail(403, "Pedidos pelo tablet estão desativados.");
      const table = await tableFor(db, store, input.token);
      const duplicate = await q(
        db,
        "SELECT id,total,tenant_id,table_id FROM orders WHERE request_id = ?",
        input.requestId,
      ).first();
      if (duplicate) {
        if (duplicate.tenant_id !== store.id || duplicate.table_id !== table.id)
          fail(409, "Identificador de pedido já utilizado.");
        return json({ id: duplicate.id, total: duplicate.total });
      }
      const recent = await q(
        db,
        "SELECT COUNT(*) AS n FROM orders WHERE tenant_id = ? AND table_id = ? AND created_at > ?",
        store.id,
        table.id,
        new Date(Date.now() - 60000).toISOString(),
      ).first();
      if (recent.n >= 4)
        fail(429, "Aguarde um minuto para enviar outro pedido.");
      const menu = await catalog(db, store);
      let total = 0;
      const items = input.items.map((item) => {
        const p = menu.products.find((p) => p.id === item.productId);
        if (!p || !p.available || !inSchedule(p, config.timezone))
          fail(
            409,
            "Um produto não está mais disponível. Atualize seu pedido.",
          );
        if (!p.variants[item.variant]) fail(400, "Tamanho inválido.");
        if (item.extras.length && !config.features.extras)
          fail(400, "Adicionais estão desativados.");
        if (
          new Set(item.extras).size !== item.extras.length ||
          item.extras.some((i) => !p.extras[i])
        )
          fail(400, "Adicional inválido.");
        const unit =
          finalPrice(p, item.variant) +
          item.extras.reduce((s, i) => s + p.extras[i].price, 0);
        total += unit * item.quantity;
        return {
          name: p.name,
          variant: p.variants[item.variant].name,
          extras: item.extras.map((i) => p.extras[i].name),
          quantity: item.quantity,
          unit,
          notes: config.features.notes ? item.notes : "",
        };
      });
      const id = uid();
      await q(
        db,
        "INSERT INTO orders (id,tenant_id,table_id,items,total,notes,status,created_at,request_id) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING",
        id,
        store.id,
        table.id,
        JSON.stringify(items),
        total,
        config.features.notes ? input.notes : "",
        "new",
        iso(),
        input.requestId,
      ).run();
      const saved = await q(
        db,
        "SELECT id,total,tenant_id,table_id FROM orders WHERE request_id = ?",
        input.requestId,
      ).first();
      if (saved.tenant_id !== store.id || saved.table_id !== table.id)
        fail(409, "Identificador de pedido já utilizado.");
      return json({ id: saved.id, total: saved.total }, 201);
    }
    if (!path.startsWith("/api/admin")) fail(404, "Página não encontrada.");
    const member = await admin(req, db, store);
    if (path === "/api/admin/data" && req.method === "GET") {
      const [menu, tables, members, calls, orders, audit] = await Promise.all([
        catalog(db, store, true),
        q(
          db,
          "SELECT * FROM dining_tables WHERE tenant_id = ? ORDER BY name",
          store.id,
        ).all(),
        q(
          db,
          "SELECT id,email,role,user_id FROM members WHERE tenant_id = ?",
          store.id,
        ).all(),
        q(
          db,
          "SELECT c.*,t.name AS table_name FROM calls c JOIN dining_tables t ON c.table_id=t.id WHERE c.tenant_id = ? ORDER BY c.created_at DESC LIMIT 100",
          store.id,
        ).all(),
        q(
          db,
          "SELECT o.*,t.name AS table_name FROM orders o JOIN dining_tables t ON o.table_id=t.id WHERE o.tenant_id = ? ORDER BY o.created_at DESC LIMIT 100",
          store.id,
        ).all(),
        q(
          db,
          "SELECT * FROM audit WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 100",
          store.id,
        ).all(),
      ]);
      return json({
        ...menu,
        store: {
          id: store.id,
          slug: store.slug,
          name: store.name,
          config: JSON.parse(store.config),
        },
        tables: tables.results,
        members: member.role === "owner" ? members.results : [],
        calls: calls.results,
        orders: orders.results.map((o) => ({
          ...o,
          items: JSON.parse(o.items),
        })),
        audit: member.role !== "staff" ? audit.results : [],
        role: member.role,
      });
    }
    if (path === "/api/admin/availability" && req.method === "POST") {
      const input = z
        .object({ id: text(100), available: z.boolean() })
        .parse(await body(req));
      if (
        !(await q(
          db,
          "SELECT id FROM products WHERE id = ? AND tenant_id = ?",
          input.id,
          store.id,
        ).first())
      )
        fail(404, "Produto não encontrado.");
      await change(
        db,
        store,
        member.email,
        `Disponibilidade: ${input.id} → ${input.available ? "disponível" : "esgotado"}`,
        [
          q(
            db,
            "UPDATE products SET available = ? WHERE id = ? AND tenant_id = ?",
            Number(input.available),
            input.id,
            store.id,
          ),
        ],
      );
      return json({ ok: true });
    }
    if (/^\/api\/admin\/(call|order)\//.test(path) && req.method === "POST") {
      const isCall = path.includes("/call/");
      const id = path.split("/").pop();
      const { status } = z
        .object({
          status: z.enum([
            "done",
            "cancelled",
            "preparing",
            "ready",
            "delivered",
          ]),
        })
        .parse(await body(req));
      if (isCall && !["done", "cancelled"].includes(status))
        fail(400, "Situação inválida.");
      if (
        !isCall &&
        !["cancelled", "preparing", "ready", "delivered"].includes(status)
      )
        fail(400, "Situação inválida.");
      const table = isCall ? "calls" : "orders";
      const row = await q(
        db,
        `SELECT status FROM ${table} WHERE id = ? AND tenant_id = ?`,
        id,
        store.id,
      ).first();
      if (!row) fail(404, "Registro não encontrado.");
      const allowed: Record<string, string[]> = {
        new: ["preparing", "cancelled"],
        preparing: ["ready", "cancelled"],
        ready: ["delivered", "cancelled"],
        pending: ["done", "cancelled"],
      };
      if (!allowed[row.status]?.includes(status))
        fail(409, "Esta alteração de situação não é permitida.");
      await change(
        db,
        store,
        member.email,
        `${isCall ? "Chamado" : "Pedido"} ${id}: ${status}`,
        [
          q(
            db,
            `UPDATE ${table} SET status = ? WHERE id = ? AND tenant_id = ?`,
            status,
            id,
            store.id,
          ),
        ],
      );
      return json({ ok: true });
    }
    await admin(req, db, store, ["owner", "admin"]);
    if (path === "/api/admin/product" && req.method === "POST") {
      const p = productSchema.parse(await body(req));
      const id = p.id || uid();
      if (
        !(await q(
          db,
          "SELECT id FROM categories WHERE id = ? AND tenant_id = ?",
          p.categoryId,
          store.id,
        ).first())
      )
        fail(400, "Categoria inválida.");
      const found = await q(
        db,
        "SELECT tenant_id FROM products WHERE id = ?",
        id,
      ).first();
      if (found && found.tenant_id !== store.id)
        fail(403, "Produto de outro estabelecimento.");
      if (
        p.image.startsWith("/api/media/") &&
        !p.image.startsWith(`/api/media/${store.id}/`)
      )
        fail(400, "Imagem de outro estabelecimento.");
      await change(db, store, member.email, `Produto salvo: ${p.name}`, [
        q(
          db,
          "INSERT INTO products (id,tenant_id,category_id,data,available,sort) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET category_id=excluded.category_id,data=excluded.data,available=excluded.available,sort=excluded.sort",
          id,
          store.id,
          p.categoryId,
          JSON.stringify({ ...p, id }),
          Number(p.available),
          p.sort,
        ),
      ]);
      return json({ id });
    }
    if (path === "/api/admin/category" && req.method === "POST") {
      const c = z
        .object({
          id: z.string().max(100).optional(),
          name: text(80),
          parentId: z.string().max(100).nullable(),
          icon: z.enum(["coffee", "cake", "sandwich", "leaf"]),
          sort: z.number().int().min(0).max(9999),
          active: z.boolean(),
        })
        .parse(await body(req));
      const id = c.id || uid();
      const existing = await q(
        db,
        "SELECT tenant_id,parent_id FROM categories WHERE id = ?",
        id,
      ).first();
      if (existing && existing.tenant_id !== store.id)
        fail(403, "Categoria de outro estabelecimento.");
      if (c.parentId) {
        const parent = await q(
          db,
          "SELECT parent_id FROM categories WHERE id = ? AND tenant_id = ?",
          c.parentId,
          store.id,
        ).first();
        if (!parent || parent.parent_id || c.parentId === id)
          fail(400, "Escolha uma categoria principal válida.");
        if (
          await q(
            db,
            "SELECT id FROM categories WHERE parent_id = ?",
            id,
          ).first()
        )
          fail(
            400,
            "Esta categoria possui subdivisões e deve continuar como principal.",
          );
      }
      await change(db, store, member.email, `Categoria salva: ${c.name}`, [
        q(
          db,
          "INSERT INTO categories (id,tenant_id,parent_id,name,icon,sort,active) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET parent_id=excluded.parent_id,name=excluded.name,icon=excluded.icon,sort=excluded.sort,active=excluded.active",
          id,
          store.id,
          c.parentId,
          c.name,
          c.icon,
          c.sort,
          Number(c.active),
        ),
      ]);
      return json({ id });
    }
    if (path === "/api/admin/settings" && req.method === "POST") {
      const input = z
        .object({ name: text(100), config: configSchema })
        .parse(await body(req));
      if (
        input.config.logo.startsWith("/api/media/") &&
        !input.config.logo.startsWith(`/api/media/${store.id}/`)
      )
        fail(400, "Imagem de outro estabelecimento.");
      await change(
        db,
        store,
        member.email,
        "Personalização e módulos atualizados",
        [
          q(
            db,
            "UPDATE establishments SET name = ?,config = ? WHERE id = ?",
            input.name,
            JSON.stringify(input.config),
            store.id,
          ),
        ],
      );
      return json({ ok: true });
    }
    if (path === "/api/admin/table" && req.method === "POST") {
      const input = z
        .object({
          id: z.string().max(100).optional(),
          name: text(60),
          active: z.boolean(),
        })
        .parse(await body(req));
      const id = input.id || uid();
      const found = await q(
        db,
        "SELECT tenant_id FROM dining_tables WHERE id = ?",
        id,
      ).first();
      if (found && found.tenant_id !== store.id)
        fail(403, "Mesa de outro estabelecimento.");
      await change(db, store, member.email, `Mesa salva: ${input.name}`, [
        q(
          db,
          "INSERT INTO dining_tables (id,tenant_id,name,token,active) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,active=excluded.active",
          id,
          store.id,
          input.name,
          uid(),
          Number(input.active),
        ),
      ]);
      return json({ id });
    }
    if (path === "/api/admin/upload" && req.method === "POST") {
      if (!env.BUCKET) fail(503, "Armazenamento de imagens indisponível.");
      const form = await req.formData();
      const file = form.get("file");
      if (
        !(file instanceof File) ||
        file.size > 5 * 1024 * 1024 ||
        file.size < 12
      )
        fail(400, "Envie uma foto PNG, JPEG ou WebP de até 5 MB.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      let extension = "";
      if (
        bytes[0] === 137 &&
        bytes[1] === 80 &&
        bytes[2] === 78 &&
        bytes[3] === 71
      )
        extension = "png";
      else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
        extension = "jpg";
      else if (
        new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
        new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
      )
        extension = "webp";
      if (!extension)
        fail(400, "Formato de imagem inválido. Use PNG, JPEG ou WebP.");
      const key = `${store.id}/${uid()}.${extension}`;
      await env.BUCKET.put(key, bytes, {
        httpMetadata: {
          contentType: `image/${extension === "jpg" ? "jpeg" : extension}`,
        },
      });
      await change(db, store, member.email, `Imagem enviada: ${file.name}`, []);
      return json({ url: `/api/media/${key}` });
    }
    if (path === "/api/admin/member" && req.method === "POST") {
      await admin(req, db, store, ["owner"]);
      const input = z
        .object({
          email: z
            .string()
            .email()
            .max(200)
            .transform((v) => v.toLowerCase()),
          role: z.enum(["admin", "staff"]),
        })
        .parse(await body(req));
      const current = await q(
        db,
        "SELECT role FROM members WHERE tenant_id = ? AND email = ?",
        store.id,
        input.email,
      ).first();
      if (current?.role === "owner")
        fail(400, "O responsável não pode ser alterado.");
      await change(
        db,
        store,
        member.email,
        `Acesso atualizado: ${input.email}`,
        [
          q(
            db,
            "INSERT INTO members (id,tenant_id,email,role) VALUES (?,?,?,?) ON CONFLICT(tenant_id,email) DO UPDATE SET role=excluded.role",
            uid(),
            store.id,
            input.email,
            input.role,
          ),
        ],
      );
      return json({ ok: true });
    }
    if (
      /^\/api\/admin\/(product|category|member)\//.test(path) &&
      req.method === "DELETE"
    ) {
      const type = path.split("/")[3];
      const id = decodeURIComponent(path.split("/")[4] || "");
      const table = {
        product: "products",
        category: "categories",
        member: "members",
      }[type]!;
      const found = await q(
        db,
        `SELECT * FROM ${table} WHERE id = ? AND tenant_id = ?`,
        id,
        store.id,
      ).first();
      if (!found) fail(404, "Registro não encontrado.");
      if (
        type === "category" &&
        ((await q(
          db,
          "SELECT id FROM products WHERE category_id = ? AND tenant_id = ?",
          id,
          store.id,
        ).first()) ||
          (await q(
            db,
            "SELECT id FROM categories WHERE parent_id = ? AND tenant_id = ?",
            id,
            store.id,
          ).first()))
      )
        fail(
          409,
          "Mova os produtos e subdivisões antes de excluir esta categoria.",
        );
      if (type === "member") {
        await admin(req, db, store, ["owner"]);
        if (found.role === "owner")
          fail(400, "O responsável não pode ser removido.");
      }
      await change(db, store, member.email, `Exclusão de ${type}: ${id}`, [
        q(
          db,
          `DELETE FROM ${table} WHERE id = ? AND tenant_id = ?`,
          id,
          store.id,
        ),
      ]);
      return json({ ok: true });
    }
    fail(404, "Ação não encontrada.");
  } catch (error) {
    if (error instanceof APIError)
      return json({ error: error.message }, error.status);
    if (error instanceof z.ZodError)
      return json(
        {
          error: "Revise os campos informados.",
          details: error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
        },
        400,
      );
    console.error("API failure", error);
    return json(
      { error: "Não foi possível concluir a solicitação. Tente novamente." },
      500,
    );
  }
}
