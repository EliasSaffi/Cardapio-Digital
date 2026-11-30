"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  Coffee,
  LayoutDashboard,
  Package,
  FolderTree,
  UtensilsCrossed,
  Bell,
  ShoppingBag,
  Palette,
  Users,
  History,
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  ExternalLink,
  Upload,
  Image as ImageIcon,
  Printer,
  QrCode,
  LogOut,
  Settings,
  ChevronDown,
} from "lucide-react";
import QRCode from "qrcode";
import { Modal, api } from "./ui";
import {
  money,
  type Product,
  type Category,
  type Config,
  type Variant,
} from "../lib/types";
import { seedProducts } from "../lib/seed";
type AdminData = {
  products: Product[];
  categories: Category[];
  store: { id: string; slug: string; name: string; config: Config };
  tables: any[];
  members: any[];
  calls: any[];
  orders: any[];
  audit: any[];
  role: string;
};
const sectionNames: Record<string, string> = {
  dashboard: "Visão geral",
  products: "Produtos",
  categories: "Categorias",
  calls: "Atendimento",
  orders: "Pedidos",
  tables: "Mesas e QR Codes",
  settings: "Personalização",
  members: "Equipe",
  audit: "Histórico",
};
const sections = [
  ["dashboard", LayoutDashboard],
  ["products", Package],
  ["categories", FolderTree],
  ["calls", Bell],
  ["orders", ShoppingBag],
  ["tables", UtensilsCrossed],
  ["settings", Palette],
  ["members", Users],
  ["audit", History],
] as const;
const statusNames: Record<string, string> = {
  pending: "Pendente",
  done: "Atendido",
  cancelled: "Cancelado",
  new: "Novo",
  preparing: "Em preparo",
  ready: "Pronto",
  delivered: "Entregue",
};
const roles: Record<string, string> = {
  owner: "Responsável",
  admin: "Administrador",
  staff: "Atendente",
};
const emptyProduct = (categoryId: string): Product => ({
  id: "",
  categoryId,
  name: "",
  description: "",
  ingredients: "",
  allergens: "",
  tags: [],
  image: "",
  variants: [{ name: "Unidade", price: 0 }],
  extras: [],
  available: true,
  featured: false,
  promotion: 0,
  sort: 0,
  startTime: "",
  endTime: "",
});

export default function AdminApp() {
  const [store, setStore] = useState("casa"),
    [me, setMe] = useState<any>(undefined),
    [data, setData] = useState<AdminData | null>(null),
    [section, setSection] = useState("dashboard");
  const [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState("");
  const [product, setProduct] = useState<Product | null>(null),
    [category, setCategory] = useState<Category | null>(null),
    [table, setTable] = useState<any>(null),
    [qr, setQr] = useState<{ url: string; image: string; name: string } | null>(
      null,
    ),
    [deleting, setDeleting] = useState<{
      type: string;
      id: string;
      name: string;
    } | null>(null);
  useEffect(() => {
    const s = new URLSearchParams(location.search).get("s") || "casa";
    setStore(s);
    let alive = true;
    async function load() {
      try {
        const user = await api("/api/me", s);
        if (!alive) return;
        setMe(user);
        if (user.role) {
          const d = await api<AdminData>("/api/admin/data", s);
          if (alive) setData(d);
        }
        setError("");
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    }
    load();
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 10000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 7000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    document.title = "Administração | Cardápio";
    document.documentElement.style.fontSize = "100%";
    document.documentElement.dataset.contrast = "normal";
  }, []);
  async function reload() {
    setData(await api<AdminData>("/api/admin/data", store));
  }
  async function mutate(
    path: string,
    body: unknown,
    message = "Alterações salvas.",
    method = "POST",
  ) {
    setBusy(true);
    try {
      await api(path, store, body, method);
      await reload();
      setToast(message);
      return true;
    } catch (e) {
      setToast((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function setup(body: any) {
    setBusy(true);
    try {
      const result = await api("/api/setup", store, body);
      location.href = `/admin?s=${result.slug}`;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function showQR(t: any) {
    const url = `${location.origin}/?s=${encodeURIComponent(store)}&mesa=${encodeURIComponent(t.token)}`;
    const image = await QRCode.toDataURL(url, {
      width: 360,
      margin: 3,
      color: { dark: "#332820", light: "#ffffff" },
    });
    setQr({ url, image, name: t.name });
  }
  const pendingCalls = data?.calls.filter((c) => c.status === "pending") || [],
    pendingOrders =
      data?.orders.filter(
        (o) => !["delivered", "cancelled"].includes(o.status),
      ) || [];
  if (me === undefined)
    return (
      <div className="loading-screen">
        <Coffee size={42} />
        <h1>{error || "Abrindo a administração…"}</h1>
        {error && (
          <button className="primary" onClick={() => location.reload()}>
            Tentar novamente
          </button>
        )}
      </div>
    );
  if (!me.role)
    return (
      <main className="setup-screen">
        <a className="back-link" href={`/?s=${store}`}>
          Voltar ao cardápio
        </a>
        <div className="setup-card">
          <span className="brand-mark">
            <Coffee size={34} />
          </span>
          <p className="eyebrow">CUIDADO EM CADA DETALHE</p>
          <h1>
            Seu cardápio,
            <br />
            <em>do seu jeito.</em>
          </h1>
          <p>
            Gerencie os sabores da casa, organize as mesas e acompanhe o
            atendimento em um só lugar.
          </p>
          {error && (
            <p role="alert" className="error-box">
              {error}
            </p>
          )}
          {!me.user ? (
            <>
              <a
                className="primary full"
                href={`/signin-with-chatgpt?return_to=${encodeURIComponent(`/admin?s=${store}`)}`}
                target="_top"
              >
                Entrar com ChatGPT
              </a>
              <p className="help-text">
                O acesso da equipe é protegido. Clientes consultam o cardápio
                sem criar uma conta no aplicativo.
              </p>
            </>
          ) : (
            <>
              <p>
                Conta conectada: <strong>{me.user.email}</strong>
              </p>
              {me.canClaim && (
                <button
                  className="primary full"
                  disabled={busy}
                  onClick={() => setup({ claim: true })}
                >
                  {busy
                    ? "Ativando…"
                    : "Ativar administração desta demonstração"}
                </button>
              )}
              {!me.canClaim && (
                <p className="error-box">
                  Você ainda não tem acesso a este estabelecimento. Peça ao
                  responsável para adicionar seu e-mail na seção Equipe.
                </p>
              )}
              {me.stores?.map((s: any) => (
                <a
                  className="secondary full"
                  key={s.slug}
                  href={`/admin?s=${s.slug}`}
                >
                  {s.name}
                </a>
              ))}
              <details className="setup-details">
                <summary>Criar outro estabelecimento</summary>
                <form
                  className="form-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    setup({ name: f.get("name"), slug: f.get("slug") });
                  }}
                >
                  <Field label="Nome do estabelecimento">
                    <input name="name" required maxLength={100} />
                  </Field>
                  <Field label="Endereço curto (somente letras, números e hífen)">
                    <input
                      name="slug"
                      required
                      pattern="[a-z][a-z0-9-]{2,45}"
                      placeholder="cafe-da-esquina"
                    />
                  </Field>
                  <button className="primary" disabled={busy}>
                    Criar estabelecimento
                  </button>
                </form>
              </details>
              <a
                className="back-link"
                href={`/signout-with-chatgpt?return_to=${encodeURIComponent(`/admin?s=${store}`)}`}
                target="_top"
              >
                Sair desta conta
              </a>
            </>
          )}
        </div>
      </main>
    );
  if (!data)
    return (
      <div className="loading-screen">
        <Coffee size={42} />
        <p>{error || "Carregando seus dados…"}</p>
      </div>
    );
  const canEdit = data.role !== "staff";
  return (
    <div className="admin-app">
      <aside className="admin-sidebar">
        <a href={`/?s=${store}`} className="brand">
          <span className="brand-mark">
            <Coffee size={27} />
          </span>
          <span>
            <strong>{data.store.name}</strong>
            <small>Administração</small>
          </span>
        </a>
        <nav aria-label="Painel administrativo">
          {sections
            .filter(
              ([id]) =>
                canEdit ||
                ["dashboard", "products", "calls", "orders"].includes(id),
            )
            .filter(([id]) => id !== "members" || data.role === "owner")
            .map(([id, Icon]) => (
              <button
                key={id}
                className={`nav-item ${section === id ? "active" : ""}`}
                onClick={() => {
                  setSection(id);
                  setSearch("");
                }}
              >
                <Icon size={20} />
                <span>{sectionNames[id]}</span>
                {id === "calls" && pendingCalls.length > 0 && (
                  <span className="notification-count">
                    {pendingCalls.length}
                  </span>
                )}
              </button>
            ))}
        </nav>
        <div className="admin-user">
          <span>{me.user.email}</span>
          <small>{roles[data.role]}</small>
          <a href="/signout-with-chatgpt?return_to=/admin" target="_top">
            <LogOut size={16} />
            Sair
          </a>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="eyebrow">PAINEL DA CASA</span>
            <h1>{sectionNames[section]}</h1>
          </div>
          <div className="row-actions">
            <a
              className="secondary"
              href={`/?s=${store}`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={17} />
              Ver cardápio
            </a>
            <a
              className="icon-button"
              aria-label="Sair da administração"
              href={`/signout-with-chatgpt?return_to=${encodeURIComponent(`/admin?s=${store}`)}`}
              target="_top"
            >
              <LogOut size={20} />
            </a>
          </div>
        </header>
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        <div className="admin-content">
          {section === "dashboard" && (
            <>
              <div className="dashboard-greeting">
                <div>
                  <p className="eyebrow">TUDO PRONTO PARA RECEBER BEM</p>
                  <h2>
                    Boas experiências
                    <br />
                    começam nos detalhes.
                  </h2>
                  <p>
                    Seu cardápio se atualiza automaticamente nos tablets a cada
                    10 segundos.
                  </p>
                </div>
                <Coffee size={96} strokeWidth={1} />
              </div>
              <div className="stats-grid">
                {[
                  [data.products.length, "Produtos no cardápio", Package],
                  [
                    data.products.filter((p) => p.available).length,
                    "Produtos disponíveis",
                    Check,
                  ],
                  [pendingCalls.length, "Chamados pendentes", Bell],
                  [pendingOrders.length, "Pedidos em andamento", ShoppingBag],
                ].map(([count, label, Icon]: any) => (
                  <div className="stat-card" key={label}>
                    <Icon size={23} />
                    <strong>{count}</strong>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <div className="admin-two-col">
                <section className="admin-panel">
                  <h3>Precisa da sua atenção</h3>
                  {pendingCalls.length === 0 && pendingOrders.length === 0 ? (
                    <p>
                      Nenhuma solicitação pendente. Tudo tranquilo por aqui.
                    </p>
                  ) : (
                    <>
                      <button
                        className="secondary full"
                        onClick={() => setSection("calls")}
                      >
                        {pendingCalls.length} chamado(s) para atender
                      </button>
                      <button
                        className="secondary full"
                        onClick={() => setSection("orders")}
                      >
                        {pendingOrders.length} pedido(s) para acompanhar
                      </button>
                    </>
                  )}
                </section>
                <section className="admin-panel">
                  <h3>Comece por aqui</h3>
                  <p>
                    Revise os preços e alergênicos, personalize a identidade da
                    casa e imprima o QR Code de cada mesa.
                  </p>
                  <button
                    className="primary"
                    onClick={() => setSection("tables")}
                  >
                    <QrCode size={18} />
                    Preparar as mesas
                  </button>
                </section>
              </div>
              {data.store.config.demo && (
                <div className="notice-box">
                  <strong>Demonstração ativa.</strong> As fotos são
                  ilustrativas. Revise composição, alergênicos, preços e
                  disponibilidade; depois desative o aviso em Personalização.
                </div>
              )}
            </>
          )}
          {section === "products" && (
            <>
              <div className="admin-toolbar">
                <label className="search-field">
                  <Search size={19} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar produto"
                    aria-label="Buscar produto no painel"
                  />
                </label>
                {canEdit && (
                  <button
                    className="primary"
                    onClick={() =>
                      setProduct(emptyProduct(data.categories[0]?.id || ""))
                    }
                  >
                    <Plus size={19} />
                    Novo produto
                  </button>
                )}
              </div>
              <div className="admin-product-list">
                {data.products
                  .filter((p) =>
                    p.name.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((p) => (
                    <article className="admin-product-row" key={p.id}>
                      <img src={p.image || "/images/cappuccino.webp"} alt="" />
                      <div className="admin-product-name">
                        <h3>{p.name}</h3>
                        <p>
                          {
                            data.categories.find((c) => c.id === p.categoryId)
                              ?.name
                          }{" "}
                          · {p.variants[0].name}
                        </p>
                        {p.featured && (
                          <span className="mini-badge">Destaque</span>
                        )}
                      </div>
                      <strong className="admin-price">
                        {money(p.variants[0].price)}
                      </strong>
                      <button
                        className={`availability ${p.available ? "available" : ""}`}
                        disabled={busy}
                        onClick={() =>
                          mutate(
                            "/api/admin/availability",
                            { id: p.id, available: !p.available },
                            "Disponibilidade atualizada nos tablets.",
                          )
                        }
                        aria-label={`${p.name}: ${p.available ? "disponível, marcar esgotado" : "esgotado, marcar disponível"}`}
                      >
                        <span className={`toggle ${p.available ? "on" : ""}`}>
                          <span />
                        </span>
                        {p.available ? "Disponível" : "Esgotado"}
                      </button>
                      {canEdit && (
                        <div className="row-actions">
                          <button
                            className="icon-button"
                            aria-label={`Editar ${p.name}`}
                            onClick={() => setProduct(structuredClone(p))}
                          >
                            <Pencil size={18} />
                          </button>
                          <button
                            className="icon-button danger"
                            aria-label={`Excluir ${p.name}`}
                            onClick={() =>
                              setDeleting({
                                type: "product",
                                id: p.id,
                                name: p.name,
                              })
                            }
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
              </div>
            </>
          )}
          {section === "categories" && (
            <>
              <div className="admin-toolbar">
                <p>
                  Organize as categorias e suas subdivisões. A ordem menor
                  aparece primeiro.
                </p>
                <button
                  className="primary"
                  onClick={() =>
                    setCategory({
                      id: "",
                      name: "",
                      parentId: null,
                      icon: "coffee",
                      sort: 0,
                      active: true,
                    })
                  }
                >
                  <Plus size={18} />
                  Nova categoria
                </button>
              </div>
              <div className="admin-panel category-list">
                {data.categories
                  .filter((c) => !c.parentId)
                  .map((c) => (
                    <div key={c.id}>
                      <CategoryRow
                        category={c}
                        onEdit={() => setCategory(c)}
                        onDelete={() =>
                          setDeleting({
                            type: "category",
                            id: c.id,
                            name: c.name,
                          })
                        }
                      />
                      <div className="category-children">
                        {data.categories
                          .filter((child) => child.parentId === c.id)
                          .map((child) => (
                            <CategoryRow
                              key={child.id}
                              category={child}
                              onEdit={() => setCategory(child)}
                              onDelete={() =>
                                setDeleting({
                                  type: "category",
                                  id: child.id,
                                  name: child.name,
                                })
                              }
                            />
                          ))}
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}
          {section === "tables" && (
            <>
              <div className="admin-toolbar">
                <p>Associe cada tablet ao link da mesa ou imprima o QR Code.</p>
                <button
                  className="primary"
                  onClick={() => setTable({ name: "", active: true })}
                >
                  <Plus size={18} />
                  Nova mesa
                </button>
              </div>
              <div className="table-grid">
                {data.tables.map((t) => (
                  <article
                    className={`admin-panel table-card ${!t.active ? "inactive" : ""}`}
                    key={t.id}
                  >
                    <UtensilsCrossed size={28} />
                    <h3>{t.name}</h3>
                    <p>{t.active ? "Ativa para atendimento" : "Desativada"}</p>
                    <button
                      className="primary full"
                      disabled={!t.active}
                      onClick={() => showQR(t)}
                    >
                      <QrCode size={18} />
                      Ver QR Code
                    </button>
                    <button
                      className="secondary full"
                      onClick={() => setTable(t)}
                    >
                      <Pencil size={17} />
                      Editar mesa
                    </button>
                  </article>
                ))}
              </div>
            </>
          )}
          {section === "calls" && (
            <>
              <p className="section-description">
                Chamados de atendente e pedidos de conta. Atualização automática
                a cada 10 segundos.
              </p>
              <div className="requests-list">
                {data.calls.map((c) => (
                  <article
                    className={`request-row ${c.status === "pending" ? "pending" : ""}`}
                    key={c.id}
                  >
                    <span className="request-icon">
                      <Bell size={23} />
                    </span>
                    <div>
                      <h3>{c.table_name}</h3>
                      <p>
                        {c.kind === "bill"
                          ? "Solicitou a conta"
                          : "Chamou um atendente"}{" "}
                        · {date(c.created_at)}
                      </p>
                    </div>
                    <span className={`status ${c.status}`}>
                      {statusNames[c.status]}
                    </span>
                    {c.status === "pending" && (
                      <div className="row-actions">
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() =>
                            mutate(
                              `/api/admin/call/${c.id}`,
                              { status: "done" },
                              "Atendimento concluído.",
                            )
                          }
                        >
                          <Check size={18} />
                          Atendido
                        </button>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() =>
                            mutate(`/api/admin/call/${c.id}`, {
                              status: "cancelled",
                            })
                          }
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {data.calls.length === 0 && (
                <Empty text="Nenhum chamado recebido. As solicitações de cada mesa vão aparecer aqui." />
              )}
            </>
          )}
          {section === "orders" && (
            <>
              {!data.store.config.features.cart && (
                <div className="notice-box">
                  Pedidos pelo cardápio estão desativados. Você pode habilitar o
                  módulo em Personalização.
                </div>
              )}
              <div className="orders-grid">
                {data.orders.map((o) => (
                  <article className="admin-panel order-card" key={o.id}>
                    <div className="order-top">
                      <h3>
                        {o.table_name}{" "}
                        <small>#{o.id.slice(0, 6).toUpperCase()}</small>
                      </h3>
                      <span className={`status ${o.status}`}>
                        {statusNames[o.status]}
                      </span>
                    </div>
                    <small>{date(o.created_at)}</small>
                    {o.items.map((i: any, n: number) => (
                      <div className="order-item" key={n}>
                        <strong>
                          {i.quantity} × {i.name}
                        </strong>
                        <small>
                          {i.variant}
                          {i.extras.length > 0
                            ? ` · ${i.extras.join(", ")}`
                            : ""}
                        </small>
                        {i.notes && <p>Obs.: {i.notes}</p>}
                        <span>{money(i.unit * i.quantity)}</span>
                      </div>
                    ))}
                    {o.notes && <p className="allergen-box">{o.notes}</p>}
                    <div className="total-row">
                      <span>Total</span>
                      <strong>{money(o.total)}</strong>
                    </div>
                    <div className="row-actions">
                      {["new", "preparing", "ready"].includes(o.status) && (
                        <>
                          <button
                            className="primary"
                            disabled={busy}
                            onClick={() =>
                              mutate(`/api/admin/order/${o.id}`, {
                                status:
                                  o.status === "new"
                                    ? "preparing"
                                    : o.status === "preparing"
                                      ? "ready"
                                      : "delivered",
                              })
                            }
                          >
                            {o.status === "new"
                              ? "Iniciar preparo"
                              : o.status === "preparing"
                                ? "Marcar pronto"
                                : "Confirmar entrega"}
                          </button>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() =>
                              mutate(`/api/admin/order/${o.id}`, {
                                status: "cancelled",
                              })
                            }
                          >
                            Cancelar
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              {data.orders.length === 0 && (
                <Empty text="Os pedidos enviados pelas mesas vão aparecer aqui." />
              )}
            </>
          )}
          {section === "settings" && (
            <SettingsForm
              key={data.store.id}
              initial={data.store}
              busy={busy}
              onSave={(v) => mutate("/api/admin/settings", v)}
              onUpload={async (f) => {
                const form = new FormData();
                form.set("file", f);
                const result = await api("/api/admin/upload", store, form);
                return result.url;
              }}
            />
          )}
          {section === "members" && (
            <section className="admin-panel">
              <h2>Quem cuida da casa</h2>
              <p>
                Adicione o e-mail da conta ChatGPT do funcionário. O acesso será
                reconhecido quando ele entrar neste painel. Nenhum e-mail é
                enviado automaticamente.
              </p>
              <form
                className="inline-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const f = new FormData(form);
                  if (
                    await mutate(
                      "/api/admin/member",
                      { email: f.get("email"), role: f.get("role") },
                      "Acesso configurado. Compartilhe o endereço do painel com a pessoa.",
                    )
                  )
                    form.reset();
                }}
              >
                <Field label="E-mail">
                  <input type="email" name="email" required maxLength={200} />
                </Field>
                <Field label="Permissão">
                  <select name="role">
                    <option value="staff">Atendente</option>
                    <option value="admin">Administrador</option>
                  </select>
                </Field>
                <button className="primary" disabled={busy}>
                  <Plus size={18} />
                  Adicionar acesso
                </button>
              </form>
              <p className="help-text">
                Atendentes acompanham solicitações e alteram disponibilidade.
                Administradores editam o cardápio e a identidade. Somente o
                responsável gerencia a equipe.
              </p>
              {data.members.map((m) => (
                <div className="member-row" key={m.id}>
                  <div>
                    <strong>{m.email}</strong>
                    <small>
                      {m.user_id
                        ? "Acesso já utilizado"
                        : "Aguardando primeiro acesso"}
                    </small>
                  </div>
                  <span>{roles[m.role]}</span>
                  {m.role !== "owner" && (
                    <button
                      className="icon-button danger"
                      aria-label={`Remover acesso de ${m.email}`}
                      onClick={() =>
                        setDeleting({ type: "member", id: m.id, name: m.email })
                      }
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              ))}
            </section>
          )}
          {section === "audit" && (
            <section className="admin-panel">
              <h2>Histórico de alterações</h2>
              <p>
                As últimas 100 alterações administrativas, com data e
                responsável.
              </p>
              {data.audit.map((a) => (
                <div key={a.id} className="audit-row">
                  <History size={19} />
                  <div>
                    <strong>{a.action}</strong>
                    <small>
                      {a.actor} · {date(a.created_at)}
                    </small>
                  </div>
                </div>
              ))}
              {!data.audit.length && <p>Nenhuma alteração registrada ainda.</p>}
            </section>
          )}
        </div>
      </div>
      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button onClick={() => setToast("")} aria-label="Fechar mensagem">
            ×
          </button>
        </div>
      )}
      {product && (
        <ProductForm
          product={product}
          categories={data.categories}
          store={store}
          busy={busy}
          onClose={() => setProduct(null)}
          onSave={async (p) => {
            const body = { ...p, ...(!p.id ? { id: undefined } : {}) };
            if (await mutate("/api/admin/product", body)) setProduct(null);
          }}
          onError={setToast}
        />
      )}
      {category && (
        <Modal
          title={category.id ? "Editar categoria" : "Nova categoria"}
          onClose={() => setCategory(null)}
        >
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await mutate("/api/admin/category", {
                  ...category,
                  ...(!category.id ? { id: undefined } : {}),
                })
              )
                setCategory(null);
            }}
          >
            <Field label="Nome">
              <input
                value={category.name}
                onChange={(e) =>
                  setCategory({ ...category, name: e.target.value })
                }
                required
                maxLength={80}
              />
            </Field>
            <Field label="Categoria principal">
              <select
                value={category.parentId || ""}
                onChange={(e) =>
                  setCategory({ ...category, parentId: e.target.value || null })
                }
              >
                <option value="">Esta é uma categoria principal</option>
                {data.categories
                  .filter((c) => !c.parentId && c.id !== category.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Ícone">
              <select
                value={category.icon}
                onChange={(e) =>
                  setCategory({ ...category, icon: e.target.value })
                }
              >
                <option value="coffee">Café / bebida</option>
                <option value="cake">Doce / bolo</option>
                <option value="sandwich">Lanche</option>
                <option value="leaf">Folha / vegano</option>
              </select>
            </Field>
            <Field label="Ordem de exibição">
              <input
                type="number"
                value={category.sort}
                min={0}
                max={9999}
                onChange={(e) =>
                  setCategory({ ...category, sort: Number(e.target.value) })
                }
              />
            </Field>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={category.active}
                onChange={(e) =>
                  setCategory({ ...category, active: e.target.checked })
                }
              />
              Visível no cardápio
            </label>
            <button className="primary full" disabled={busy}>
              Salvar categoria
            </button>
          </form>
        </Modal>
      )}
      {table && (
        <Modal
          title={table.id ? "Editar mesa" : "Nova mesa"}
          onClose={() => setTable(null)}
        >
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await mutate("/api/admin/table", {
                  id: table.id,
                  name: table.name,
                  active: Boolean(table.active),
                })
              )
                setTable(null);
            }}
          >
            <Field label="Identificação da mesa">
              <input
                required
                maxLength={60}
                value={table.name}
                onChange={(e) => setTable({ ...table, name: e.target.value })}
                placeholder="Mesa 01"
              />
            </Field>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={Boolean(table.active)}
                onChange={(e) =>
                  setTable({ ...table, active: e.target.checked })
                }
              />
              Ativa para atendimento e pedidos
            </label>
            <button className="primary full" disabled={busy}>
              Salvar mesa
            </button>
          </form>
        </Modal>
      )}
      {qr && (
        <Modal title={qr.name} onClose={() => setQr(null)}>
          <div className="qr-sheet">
            <Coffee size={32} />
            <h2>{data.store.name}</h2>
            <p>{qr.name}</p>
            <img src={qr.image} alt={`QR Code do cardápio para ${qr.name}`} />
            <h3>Uma pausa gostosa começa aqui.</h3>
            <p>Aponte a câmera e conheça nosso cardápio.</p>
          </div>
          <div className="row-actions no-print">
            <button className="primary" onClick={() => window.print()}>
              <Printer size={18} />
              Imprimir
            </button>
            <a
              className="secondary"
              href={qr.url}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={18} />
              Abrir mesa
            </a>
            <button
              className="secondary"
              onClick={() =>
                navigator.clipboard
                  .writeText(qr.url)
                  .then(() => setToast("Link da mesa copiado."))
                  .catch(() => setToast(qr.url))
              }
            >
              Copiar link
            </button>
          </div>
        </Modal>
      )}
      {deleting && (
        <Modal title="Excluir este registro?" onClose={() => setDeleting(null)}>
          <p>
            <strong>{deleting.name}</strong>
          </p>
          <p>
            {deleting.type === "member"
              ? "A pessoa perderá o acesso a este estabelecimento."
              : "Esta exclusão é permanente. Você pode desativar o registro para preservá-lo."}
          </p>
          <div className="row-actions">
            <button className="secondary" onClick={() => setDeleting(null)}>
              Voltar
            </button>
            <button
              className="primary danger-bg"
              disabled={busy}
              onClick={async () => {
                if (
                  await mutate(
                    `/api/admin/${deleting.type}/${deleting.id}`,
                    {},
                    "Registro excluído.",
                    "DELETE",
                  )
                )
                  setDeleting(null);
              }}
            >
              Excluir registro
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="empty-state">
      <Coffee size={40} />
      <p>{text}</p>
    </div>
  );
}
function date(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
function CategoryRow({
  category: c,
  onEdit,
  onDelete,
}: {
  category: Category;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="category-row">
      <div>
        <strong>{c.name}</strong>
        <small>
          Ordem {c.sort} · {c.active ? "Ativa" : "Oculta"}
        </small>
      </div>
      <div className="row-actions">
        <button
          className="icon-button"
          aria-label={`Editar categoria ${c.name}`}
          onClick={onEdit}
        >
          <Pencil size={17} />
        </button>
        <button
          className="icon-button danger"
          aria-label={`Excluir categoria ${c.name}`}
          onClick={onDelete}
        >
          <Trash2 size={17} />
        </button>
      </div>
    </div>
  );
}
function PriceRows({
  label,
  values,
  onChange,
}: {
  label: string;
  values: Variant[];
  onChange: (v: Variant[]) => void;
}) {
  const [rowIds, setRowIds] = useState(() => values.map((_, i) => String(i)));
  return (
    <fieldset className="price-editor">
      <legend>{label}</legend>
      {values.map((v, i) => (
        <div className="price-editor-row" key={rowIds[i]}>
          <Field label="Tamanho / descrição">
            <input
              required
              maxLength={80}
              value={v.name}
              onChange={(e) =>
                onChange(
                  values.map((x, n) =>
                    n === i ? { ...x, name: e.target.value } : x,
                  ),
                )
              }
            />
          </Field>
          <Field label="Preço (R$)">
            <input
              type="number"
              step="0.01"
              min="0"
              max="10000"
              required
              defaultValue={(v.price / 100).toFixed(2)}
              onChange={(e) =>
                onChange(
                  values.map((x, n) =>
                    n === i
                      ? {
                          ...x,
                          price: Math.round(Number(e.target.value) * 100),
                        }
                      : x,
                  ),
                )
              }
            />
          </Field>
          <button
            type="button"
            className="icon-button danger"
            aria-label={`Remover ${v.name || "opção"}`}
            onClick={() => {
              setRowIds((ids) => ids.filter((_, n) => n !== i));
              onChange(values.filter((_, n) => n !== i));
            }}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      <button
        className="secondary"
        type="button"
        onClick={() => {
          setRowIds((ids) => [...ids, crypto.randomUUID()]);
          onChange([...values, { name: "", price: 0 }]);
        }}
        disabled={values.length >= 12}
      >
        <Plus size={17} />
        Adicionar opção
      </button>
    </fieldset>
  );
}
function ProductForm({
  product,
  categories,
  store,
  busy,
  onClose,
  onSave,
  onError,
}: {
  product: Product;
  categories: Category[];
  store: string;
  busy: boolean;
  onClose: () => void;
  onSave: (p: Product) => void;
  onError: (s: string) => void;
}) {
  const [p, setP] = useState(structuredClone(product)),
    [uploading, setUploading] = useState(false);
  const update = (key: keyof Product, value: any) =>
    setP((old) => ({ ...old, [key]: value }));
  async function upload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const r = await api("/api/admin/upload", store, form);
      update("image", r.url);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  return (
    <Modal
      title={product.id ? "Editar produto" : "Novo produto"}
      onClose={onClose}
      wide
    >
      <form
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!p.variants.length) {
            onError("Cadastre pelo menos um tamanho e preço.");
            return;
          }
          onSave({ ...p, tags: p.tags.map((t) => t.trim()).filter(Boolean) });
        }}
      >
        <div className="form-two">
          <Field label="Nome do produto">
            <input
              required
              maxLength={120}
              value={p.name}
              onChange={(e) => update("name", e.target.value)}
            />
          </Field>
          <Field label="Categoria">
            <select
              required
              value={p.categoryId}
              onChange={(e) => update("categoryId", e.target.value)}
            >
              {categories.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.parentId ? "↳ " : ""}
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Descrição curta">
          <input
            maxLength={300}
            value={p.description}
            onChange={(e) => update("description", e.target.value)}
          />
        </Field>
        <Field label="Ingredientes">
          <textarea
            required
            maxLength={2000}
            value={p.ingredients}
            onChange={(e) => update("ingredients", e.target.value)}
          />
        </Field>
        <Field label="Alergênicos e contato cruzado">
          <textarea
            required
            maxLength={1000}
            value={p.allergens}
            onChange={(e) => update("allergens", e.target.value)}
            placeholder="Informe os alergênicos e o risco de contato cruzado."
          />
        </Field>
        <div className="form-two">
          <Field label="Identificações (separadas por vírgulas)">
            <input
              value={p.tags.join(", ")}
              maxLength={300}
              onChange={(e) =>
                update(
                  "tags",
                  e.target.value.split(",").map((x) => x.trim()),
                )
              }
              placeholder="Vegano, Sem lactose"
            />
          </Field>
          <Field label="Desconto promocional (%)">
            <input
              type="number"
              min={0}
              max={80}
              value={p.promotion}
              onChange={(e) => update("promotion", Number(e.target.value))}
            />
          </Field>
        </div>
        <div className="image-editor">
          <img
            src={p.image || "/images/cappuccino.webp"}
            alt="Prévia da foto do produto"
          />
          <div>
            <Field label="Foto ilustrativa da biblioteca">
              <select
                value={p.image}
                onChange={(e) => update("image", e.target.value)}
              >
                <option value="">Escolher uma foto</option>
                {seedProducts.map((v) => (
                  <option value={v.image} key={v.image}>
                    {v.name}
                  </option>
                ))}
                {p.image.startsWith("/api/media/") && (
                  <option value={p.image}>Foto enviada</option>
                )}
              </select>
            </Field>
            <label className="secondary file-label">
              <Upload size={17} />
              {uploading ? "Enviando…" : "Enviar foto do produto"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploading}
                onChange={(e) => {
                  if (e.target.files?.[0]) upload(e.target.files[0]);
                }}
              />
            </label>
            <small>PNG, JPEG ou WebP · até 5 MB</small>
          </div>
        </div>
        <PriceRows
          label="Tamanhos, volumes e preços"
          values={p.variants}
          onChange={(v) => update("variants", v)}
        />
        <PriceRows
          label="Adicionais opcionais"
          values={p.extras}
          onChange={(v) => update("extras", v)}
        />
        <div className="form-three">
          <Field label="Disponível a partir de">
            <input
              type="time"
              value={p.startTime}
              onChange={(e) => update("startTime", e.target.value)}
            />
          </Field>
          <Field label="Disponível até">
            <input
              type="time"
              value={p.endTime}
              onChange={(e) => update("endTime", e.target.value)}
            />
          </Field>
          <Field label="Ordem de exibição">
            <input
              type="number"
              min={0}
              max={9999}
              value={p.sort}
              onChange={(e) => update("sort", Number(e.target.value))}
            />
          </Field>
        </div>
        <p className="help-text">
          Deixe os dois horários vazios para exibir o dia todo. É usado o fuso
          horário do estabelecimento.
        </p>
        <div className="form-two">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={p.available}
              onChange={(e) => update("available", e.target.checked)}
            />
            Disponível
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={p.featured}
              onChange={(e) => update("featured", e.target.checked)}
            />
            Destaque na tela inicial
          </label>
        </div>
        <details className="translation-editor">
          <summary>Traduções dos produtos (opcional)</summary>
          {["en", "es"].map((lang) => (
            <fieldset key={lang} className="price-editor">
              <legend>{lang === "en" ? "English" : "Español"}</legend>
              {(
                ["name", "description", "ingredients", "allergens"] as const
              ).map((key) => (
                <Field
                  key={key}
                  label={
                    {
                      name: "Nome",
                      description: "Descrição",
                      ingredients: "Ingredientes",
                      allergens: "Alergênicos",
                    }[key]
                  }
                >
                  <textarea
                    maxLength={
                      key === "name" ? 120 : key === "description" ? 300 : 2000
                    }
                    value={p.translations?.[lang]?.[key] || ""}
                    onChange={(e) =>
                      update("translations", {
                        ...p.translations,
                        [lang]: {
                          name: "",
                          description: "",
                          ingredients: "",
                          allergens: "",
                          ...p.translations?.[lang],
                          [key]: e.target.value,
                        },
                      })
                    }
                  />
                </Field>
              ))}
            </fieldset>
          ))}
        </details>
        <label className="checkbox verification">
          <input type="checkbox" required />
          Conferi ingredientes, alergênicos e identificações alimentares deste
          produto.
        </label>
        <button className="primary full" disabled={busy || uploading}>
          {busy ? "Salvando…" : "Salvar produto"}
        </button>
      </form>
    </Modal>
  );
}
function SettingsForm({
  initial,
  busy,
  onSave,
  onUpload,
}: {
  initial: AdminData["store"];
  busy: boolean;
  onSave: (v: any) => Promise<boolean>;
  onUpload: (f: File) => Promise<string>;
}) {
  const [name, setName] = useState(initial.name),
    [config, setConfig] = useState(structuredClone(initial.config)),
    [uploadError, setUploadError] = useState("");
  const change = (key: keyof Config, value: any) =>
    setConfig((c) => ({ ...c, [key]: value }));
  const featureLabels: Record<string, string> = {
    calls: "Chamar atendente",
    bill: "Solicitar a conta",
    cart: "Carrinho e pedidos pela mesa",
    extras: "Adicionais nos pedidos",
    notes: "Observações nos pedidos",
    suggestions: "Sugestões de acompanhamentos",
    presentation: "Modo apresentação durante inatividade",
  };
  return (
    <form
      className="form-stack settings-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name, config });
      }}
    >
      <section className="admin-panel">
        <h2>A identidade da casa</h2>
        <div className="form-two">
          <Field label="Nome do estabelecimento">
            <input
              value={name}
              required
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Frase da casa">
            <input
              value={config.tagline}
              maxLength={150}
              onChange={(e) => change("tagline", e.target.value)}
            />
          </Field>
        </div>
        <Field label="Boas-vindas do cardápio">
          <textarea
            value={config.description}
            maxLength={500}
            onChange={(e) => change("description", e.target.value)}
          />
        </Field>
        <details className="translation-editor">
          <summary>Traduções das boas-vindas e da frase da casa</summary>
          {["en", "es"].map((lang) => (
            <fieldset className="price-editor" key={lang}>
              <legend>{lang === "en" ? "English" : "Español"}</legend>
              {(["description", "tagline"] as const).map((key) => (
                <Field
                  label={
                    key === "description" ? "Boas-vindas" : "Frase da casa"
                  }
                  key={key}
                >
                  <textarea
                    value={config.welcomeTranslations?.[lang]?.[key] || ""}
                    maxLength={key === "description" ? 500 : 150}
                    onChange={(e) =>
                      change("welcomeTranslations", {
                        ...config.welcomeTranslations,
                        [lang]: {
                          description: "",
                          tagline: "",
                          ...config.welcomeTranslations?.[lang],
                          [key]: e.target.value,
                        },
                      })
                    }
                  />
                </Field>
              ))}
            </fieldset>
          ))}
        </details>
        <div className="form-two">
          <Field label="Cor principal">
            <input
              type="color"
              value={config.accent}
              onChange={(e) => change("accent", e.target.value)}
            />
          </Field>
          <Field label="Cor do fundo">
            <input
              type="color"
              value={config.background}
              onChange={(e) => change("background", e.target.value)}
            />
          </Field>
        </div>
        <p className="help-text">
          Confira a legibilidade das cores no cardápio. O modo de alto contraste
          mantém suas próprias cores acessíveis.
        </p>
        <Field label="Logotipo">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file)
                try {
                  change("logo", await onUpload(file));
                  setUploadError("");
                } catch (error) {
                  setUploadError((error as Error).message);
                }
            }}
          />
        </Field>
        {config.logo && (
          <div className="logo-preview">
            <img src={config.logo} alt="Logotipo atual" />
            <button
              type="button"
              className="secondary"
              onClick={() => change("logo", "")}
            >
              Remover logotipo
            </button>
          </div>
        )}
        {uploadError && <p className="error-box">{uploadError}</p>}
      </section>
      <section className="admin-panel">
        <h2>Funcionalidades da casa</h2>
        <p>Habilite somente o que sua equipe vai utilizar.</p>
        {Object.entries(featureLabels).map(([key, label]) => (
          <label className="feature-row" key={key}>
            <span>{label}</span>
            <input
              type="checkbox"
              role="switch"
              checked={config.features[key as keyof typeof config.features]}
              onChange={(e) =>
                change("features", {
                  ...config.features,
                  [key]: e.target.checked,
                })
              }
            />
          </label>
        ))}
      </section>
      <section className="admin-panel">
        <h2>Preferências de funcionamento</h2>
        <div className="form-two">
          <Field label="Voltar ao início após inatividade (minutos)">
            <input
              type="number"
              min={0}
              max={120}
              value={config.idleMinutes}
              onChange={(e) => change("idleMinutes", Number(e.target.value))}
            />
          </Field>
          <Field label="Fuso horário">
            <select
              value={config.timezone}
              onChange={(e) => change("timezone", e.target.value)}
            >
              {[
                "America/Sao_Paulo",
                "America/Manaus",
                "America/Rio_Branco",
                "America/Noronha",
                "Europe/Lisbon",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        <p className="help-text">
          Use 0 para desativar o retorno automático. A inatividade limpa o
          pedido ainda não enviado e os filtros do cliente anterior.
        </p>
        <fieldset className="variant-options">
          <legend>Idiomas disponíveis no cardápio</legend>
          {[
            ["pt", "Português"],
            ["en", "English"],
            ["es", "Español"],
          ].map(([code, text]) => (
            <label key={code}>
              <input
                type="checkbox"
                checked={config.languages.includes(code)}
                onChange={(e) =>
                  change(
                    "languages",
                    e.target.checked
                      ? [...config.languages, code]
                      : config.languages.filter((l) => l !== code),
                  )
                }
              />
              {text}
            </label>
          ))}
        </fieldset>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={config.demo}
            onChange={(e) => change("demo", e.target.checked)}
          />
          Exibir aviso de cardápio de demonstração
        </label>
      </section>
      <button className="primary" disabled={busy}>
        {busy ? "Salvando…" : "Salvar personalização"}
      </button>
    </form>
  );
}
