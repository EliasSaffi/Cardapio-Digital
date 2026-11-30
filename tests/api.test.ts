import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import {
  handleAPI,
  ensureSeed,
  type SQLDatabase,
  type SQLStatement,
} from "../lib/api";
import { seedProducts, defaultConfig } from "../lib/seed";
import { inSchedule } from "../lib/types";
let sqlite: DatabaseSync, db: SQLDatabase;
function statement(sql: string, args: unknown[] = []): SQLStatement {
  return {
    bind(...values) {
      return statement(sql, values);
    },
    async first() {
      return (sqlite.prepare(sql).get(...(args as any[])) as any) ?? null;
    },
    async all() {
      return { results: sqlite.prepare(sql).all(...(args as any[])) as any[] };
    },
    async run() {
      return sqlite.prepare(sql).run(...(args as any[]));
    },
  };
}
const owner = { id: "owner-1", email: "owner@example.test" },
  other = { id: "other-2", email: "other@example.test" },
  staff = { id: "staff-3", email: "staff@example.test" };
async function request(
  path: string,
  body?: any,
  user?: typeof owner,
  method = "POST",
  origin = "https://test.local",
) {
  const headers: Record<string, string> = {
    origin,
    "content-type": "application/json",
  };
  if (user) {
    headers["oai-authenticated-user-id"] = user.id;
    headers["oai-authenticated-user-email"] = user.email;
  }
  const response = await handleAPI(
    new Request(`https://test.local${path}`, {
      method: body === undefined ? "GET" : method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { DB: db },
  );
  return { status: response.status, data: (await response.json()) as any };
}
async function claim() {
  assert.equal(
    (await request("/api/setup", { claim: true }, owner)).status,
    200,
  );
}
async function token() {
  return (
    await db
      .prepare("SELECT token FROM dining_tables ORDER BY name LIMIT 1")
      .first()
  ).token;
}
beforeEach(async () => {
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON");
  for (const file of readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    sqlite.exec(readFileSync(`drizzle/${file}`, "utf8"));
  db = {
    prepare: (sql) => statement(sql),
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
  await ensureSeed(db);
});
afterEach(() => sqlite.close());
test("catálogo público, preços e volumes sem autenticação", async () => {
  const r = await request("/api/menu");
  assert.equal(r.status, 200);
  assert.equal(r.data.products.length, 12);
  assert.equal(r.data.categories.filter((c: any) => !c.parentId).length, 4);
  assert.equal(r.data.table, null);
  assert.equal(
    r.data.products.find((p: any) => p.id === "cappuccino").translations.en
      .name,
    "House cappuccino",
  );
  assert.equal(
    r.data.products.find((p: any) => p.id === "orange-juice").variants[1].name,
    "500 ml",
  );
});
test("proteção de administração, origem e primeira ativação", async () => {
  assert.equal((await request("/api/admin/data")).status, 401);
  assert.equal(
    (
      await request(
        "/api/setup",
        { claim: true },
        owner,
        "POST",
        "https://attacker.test",
      )
    ).status,
    403,
  );
  await claim();
  assert.equal(
    (await request("/api/setup", { claim: true }, other)).status,
    409,
  );
  assert.equal(
    (await request("/api/admin/data", undefined, other)).status,
    403,
  );
});
test("produto e categoria persistem, alterar disponibilidade muda revisão e histórico", async () => {
  await claim();
  const before = await request("/api/menu");
  const created = await request(
    "/api/admin/product",
    { ...seedProducts[0], id: undefined, name: "Café especial" },
    owner,
  );
  assert.equal(created.status, 200);
  const saved = await request("/api/menu");
  assert(saved.data.products.some((p: any) => p.id === created.data.id));
  assert.equal(
    (
      await request(
        "/api/admin/availability",
        { id: created.data.id, available: false },
        owner,
      )
    ).status,
    200,
  );
  const after = await request("/api/menu");
  assert(after.data.store.revision > before.data.store.revision);
  assert.equal(
    after.data.products.find((p: any) => p.id === created.data.id).available,
    false,
  );
  assert(
    (await request("/api/admin/data", undefined, owner)).data.audit.length >= 2,
  );
  assert.equal(
    (
      await request(
        `/api/admin/product/${created.data.id}`,
        {},
        owner,
        "DELETE",
      )
    ).status,
    200,
  );
});
test("validação rejeita preço fracionário em centavos, alergênicos vazios e categoria inválida", async () => {
  await claim();
  for (const changes of [
    { variants: [{ name: "Unidade", price: -10 }] },
    { variants: [{ name: "Unidade", price: 1.25 }] },
    { allergens: "" },
    { categoryId: "missing" },
    { startTime: "08:00", endTime: "" },
  ])
    assert.equal(
      (
        await request(
          "/api/admin/product",
          { ...seedProducts[0], ...changes },
          owner,
        )
      ).status,
      400,
    );
});
test("isolamento de estabelecimentos impede leitura e edição cruzadas", async () => {
  await claim();
  assert.equal(
    (
      await request(
        "/api/setup",
        { name: "Outro café", slug: "outro-cafe" },
        other,
      )
    ).status,
    201,
  );
  assert.equal(
    (await request("/api/admin/data?s=outro-cafe", undefined, owner)).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/api/admin/product?s=outro-cafe",
        { ...seedProducts[0] },
        other,
      )
    ).status,
    400,
  );
  const otherMenu = await request("/api/menu?s=outro-cafe");
  assert.equal(otherMenu.data.products.length, 0);
  const otherCategory = otherMenu.data.categories[0].id;
  assert.equal(
    (
      await request(
        "/api/admin/product?s=outro-cafe",
        { ...seedProducts[0], categoryId: otherCategory },
        other,
      )
    ).status,
    403,
  );
});
test("atendente pode alterar disponibilidade e atender, sem editar preços nem equipe", async () => {
  await claim();
  assert.equal(
    (
      await request(
        "/api/admin/member",
        { email: staff.email, role: "staff" },
        owner,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request("/api/admin/data", undefined, staff)).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/api/admin/availability",
        { id: "x-bacon", available: false },
        staff,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request("/api/admin/product", seedProducts[0], staff)).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/api/admin/member",
        { email: other.email, role: "admin" },
        staff,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/api/admin/settings",
        { name: "Novo", config: defaultConfig },
        staff,
      )
    ).status,
    403,
  );
});
test("chamados exigem token de mesa válido e repetição mantém chamado pendente", async () => {
  const t = await token();
  assert.equal(
    (await request("/api/service", { token: "bad", kind: "waiter" })).status,
    400,
  );
  const a = await request("/api/service", { token: t, kind: "waiter" }),
    b = await request("/api/service", { token: t, kind: "waiter" });
  assert.equal(a.status, 201);
  assert.equal(a.data.id, b.data.id);
  await claim();
  assert.equal(
    (await request(`/api/admin/call/${a.data.id}`, { status: "done" }, owner))
      .status,
    200,
  );
  assert.equal(
    (await request(`/api/admin/call/${a.data.id}`, { status: "done" }, owner))
      .status,
    409,
  );
});
test("preços e adicionais são calculados no servidor, com desconto e idempotência", async () => {
  await claim();
  const config = {
    ...defaultConfig,
    features: { ...defaultConfig.features, cart: true },
  };
  await request("/api/admin/settings", { name: "Casa", config }, owner);
  const p = seedProducts.find((p) => p.id === "x-bacon")!;
  await request("/api/admin/product", { ...p, promotion: 10 }, owner);
  const input = {
    token: await token(),
    requestId: crypto.randomUUID(),
    notes: "Mesa de teste",
    items: [
      {
        productId: "x-bacon",
        variant: 0,
        extras: [0],
        quantity: 2,
        notes: "Sem cebola",
        unit: 1,
      },
    ],
  };
  const a = await request("/api/orders", input);
  assert.equal(a.status, 201);
  assert.equal(a.data.total, (2601 + 450) * 2);
  const b = await request("/api/orders", input);
  assert.equal(b.data.id, a.data.id);
  assert.equal(
    (await request("/api/admin/data", undefined, owner)).data.orders.length,
    1,
  );
  const id = a.data.id;
  assert.equal(
    (await request(`/api/admin/order/${id}`, { status: "delivered" }, owner))
      .status,
    409,
  );
  for (const status of ["preparing", "ready", "delivered"])
    assert.equal(
      (await request(`/api/admin/order/${id}`, { status }, owner)).status,
      200,
    );
});
test("produto esgotado, categoria oculta, adicional duplicado e mesa inativa impedem pedido", async () => {
  await claim();
  await request(
    "/api/admin/settings",
    {
      name: "Casa",
      config: {
        ...defaultConfig,
        features: { ...defaultConfig.features, cart: true },
      },
    },
    owner,
  );
  const t = await token();
  const order = () => ({
    token: t,
    requestId: crypto.randomUUID(),
    notes: "",
    items: [
      { productId: "x-bacon", variant: 0, extras: [], quantity: 1, notes: "" },
    ],
  });
  const duplicateExtra = order();
  duplicateExtra.items[0].extras = [0, 0] as never[];
  assert.equal((await request("/api/orders", duplicateExtra)).status, 400);
  await request(
    "/api/admin/availability",
    { id: "x-bacon", available: false },
    owner,
  );
  assert.equal((await request("/api/orders", order())).status, 409);
  await request(
    "/api/admin/availability",
    { id: "x-bacon", available: true },
    owner,
  );
  await request(
    "/api/admin/category",
    {
      id: "lanches",
      name: "Lanches",
      parentId: null,
      icon: "sandwich",
      sort: 2,
      active: false,
    },
    owner,
  );
  assert.equal((await request("/api/orders", order())).status, 409);
  const table = await db
    .prepare("SELECT * FROM dining_tables WHERE token = ?")
    .bind(t)
    .first();
  await request(
    "/api/admin/table",
    { id: table.id, name: table.name, active: false },
    owner,
  );
  assert.equal(
    (await request("/api/service", { token: t, kind: "waiter" })).status,
    400,
  );
});
test("categoria com produtos não é excluída e classificação não é inferida", async () => {
  await claim();
  assert.equal(
    (await request("/api/admin/category/bebidas-3", {}, owner, "DELETE"))
      .status,
    409,
  );
  assert.equal(
    (
      await request(
        "/api/admin/category",
        {
          id: "bebidas",
          name: "Bebidas",
          parentId: "doces-0",
          icon: "coffee",
          sort: 0,
          active: true,
        },
        owner,
      )
    ).status,
    400,
  );
  const menu = await request("/api/menu");
  assert.deepEqual(
    menu.data.products.find((p: any) => p.id === "cheese-bread").tags,
    ["Vegetariano"],
  );
});
test("horário comercial e noturno respeitam fuso e limites exclusivos", () => {
  assert.equal(
    inSchedule(
      { startTime: "08:00", endTime: "12:00" },
      "America/Sao_Paulo",
      new Date("2026-11-30T11:00:00Z"),
    ),
    true,
  );
  assert.equal(
    inSchedule(
      { startTime: "08:00", endTime: "12:00" },
      "America/Sao_Paulo",
      new Date("2026-11-30T15:00:00Z"),
    ),
    false,
  );
  assert.equal(
    inSchedule(
      { startTime: "22:00", endTime: "06:00" },
      "America/Sao_Paulo",
      new Date("2026-12-01T04:00:00Z"),
    ),
    true,
  );
});
