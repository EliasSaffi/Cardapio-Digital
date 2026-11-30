"use client";
import { useState, useEffect, useRef, useMemo, useContext } from "react";
import {
  Coffee,
  House,
  Heart,
  Accessibility,
  Bell,
  Volume2,
  Search,
  Leaf,
  SlidersHorizontal,
  ShoppingBag,
  Plus,
  Minus,
  Check,
  ReceiptText,
  WifiOff,
  ArrowUpRight,
  Clock,
  UtensilsCrossed,
  Sun,
  Type,
  Contrast,
  RotateCcw,
  Globe,
  ChevronDown,
  Settings,
  Trash2,
} from "lucide-react";
import { Modal, categoryIcons, api, LanguageContext } from "./ui";
import { label, portion, translatedProduct } from "../lib/locale";
import {
  money,
  finalPrice,
  inSchedule,
  type Menu,
  type Product,
  type CartItem,
} from "../lib/types";

export default function MenuApp() {
  const [menu, setMenu] = useState<Menu | null>(null),
    [error, setError] = useState(""),
    [offline, setOffline] = useState(false);
  const [category, setCategory] = useState("home"),
    [sub, setSub] = useState("all"),
    [search, setSearch] = useState(""),
    [tag, setTag] = useState("");
  const [dialog, setDialog] = useState<
      "access" | "service" | "cart" | "filters" | null
    >(null),
    [detail, setDetail] = useState<Product | null>(null);
  const [toast, setToast] = useState(""),
    [font, setFont] = useState(1),
    [contrast, setContrast] = useState(false),
    [favorites, setFavorites] = useState<string[]>([]);
  const [language, setLanguage] = useState("pt"),
    [cart, setCart] = useState<CartItem[]>([]),
    [busy, setBusy] = useState(false),
    [notes, setNotes] = useState("");
  const [store, setStore] = useState("casa"),
    [token, setToken] = useState(""),
    [refresh, setRefresh] = useState(0),
    [idle, setIdle] = useState(false);
  const orderRequest = useRef("");
  const lastInteraction = useRef(Date.now());
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const s = params.get("s") || "casa",
      t = params.get("mesa") || "";
    setStore(s);
    setToken(t);
    document
      .querySelector("link[rel=manifest]")
      ?.setAttribute(
        "href",
        `/api/manifest?s=${encodeURIComponent(s)}&mesa=${encodeURIComponent(t)}`,
      );
    try {
      const a = JSON.parse(localStorage.getItem("casa-access") || "{}");
      setFont(a.font || 1);
      setContrast(Boolean(a.contrast));
      setFavorites(
        JSON.parse(localStorage.getItem(`casa-favorites-${s}`) || "[]"),
      );
    } catch {}
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const move = () => {
      lastInteraction.current = Date.now();
      setIdle(false);
    };
    window.addEventListener("pointerdown", move);
    window.addEventListener("keydown", move);
    return () => {
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("keydown", move);
    };
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const s = params.get("s") || "casa",
      t = params.get("mesa") || "";
    let disposed = false;
    const key = `casa-menu-${s}-${t}`;
    async function load() {
      try {
        const response = await fetch(
          `/api/menu?s=${encodeURIComponent(s)}&mesa=${encodeURIComponent(t)}`,
          { cache: "no-store" },
        );
        const data: any = await response.json();
        if (!response.ok) {
          if (!disposed) setError(data.error);
          return;
        }
        if (disposed) return;
        setMenu(data);
        setError("");
        setOffline(false);
        try {
          localStorage.setItem(key, JSON.stringify(data));
        } catch {}
      } catch {
        if (disposed) return;
        setOffline(true);
        try {
          const saved = localStorage.getItem(key);
          if (saved) {
            setMenu(JSON.parse(saved));
            setError("");
          } else setError("Sem conexão no momento. Toque em tentar novamente.");
        } catch {
          setError("Não foi possível carregar o cardápio.");
        }
      }
    }
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 10000);
    window.addEventListener("online", load);
    return () => {
      disposed = true;
      clearInterval(timer);
      window.removeEventListener("online", load);
    };
  }, [refresh]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    document.documentElement.style.fontSize = `${font * 100}%`;
    document.documentElement.dataset.contrast = contrast ? "high" : "normal";
    try {
      localStorage.setItem("casa-access", JSON.stringify({ font, contrast }));
    } catch {}
    return () => {};
  }, [font, contrast]);
  useEffect(() => {
    const id = setInterval(() => {
      if (
        menu?.store.config.idleMinutes &&
        Date.now() - lastInteraction.current >
          menu.store.config.idleMinutes * 60000
      ) {
        setCategory("home");
        setSub("all");
        setSearch("");
        setTag("");
        setDialog(null);
        setDetail(null);
        setCart([]);
        setNotes("");
        orderRequest.current = "";
        setIdle(true);
        window.speechSynthesis?.cancel();
      }
    }, 15000);
    return () => clearInterval(id);
  }, [menu?.store.config.idleMinutes]);
  useEffect(() => {
    if (menu) document.title = `${menu.store.name} | Cardápio`;
  }, [menu?.store.name]);
  useEffect(() => {
    document.documentElement.lang =
      language === "en" ? "en" : language === "es" ? "es" : "pt-BR";
    if (menu && !menu.store.config.languages.includes(language))
      setLanguage(menu.store.config.languages[0] || "pt");
  }, [language, menu?.store.config.languages]);
  const t = (pt: string, en: string, es: string) =>
    language === "en" ? en : language === "es" ? es : pt;
  const notify = (message: string) => setToast(message);
  function go(id: string) {
    setCategory(id);
    setSub("all");
    setSearch("");
    setTag("");
    main.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.speechSynthesis?.cancel();
  }
  function favorite(id: string) {
    setFavorites((old) => {
      const next = old.includes(id)
        ? old.filter((x) => x !== id)
        : [...old, id];
      try {
        localStorage.setItem(`casa-favorites-${store}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  }
  function speak(original: Product) {
    const p = translatedProduct(original, language);
    if (!window.speechSynthesis) {
      notify("Leitura em voz alta indisponível neste navegador.");
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(
      `${p.name}. ${p.ingredients}. ${p.allergens}. ${p.variants.map((v, i) => `${v.name}, ${money(finalPrice(p, i))}`).join(". ")}`,
    );
    u.lang =
      language === "es" ? "es-ES" : language === "en" ? "en-US" : "pt-BR";
    u.rate = 0.9;
    speechSynthesis.speak(u);
  }
  const filtered = useMemo(() => {
    if (!menu) return [];
    const children = menu.categories
      .filter((c) => c.parentId === category)
      .map((c) => c.id);
    return menu.products
      .filter((p) => inSchedule(p, menu.store.config.timezone))
      .filter((p) =>
        category === "all"
          ? true
          : category === "home"
            ? p.featured || search || tag
            : category === "favorites"
              ? favorites.includes(p.id)
              : [category, ...children].includes(p.categoryId),
      )
      .filter((p) => sub === "all" || p.categoryId === sub)
      .filter((p) => !tag || p.tags.includes(tag))
      .filter((p) =>
        `${p.name} ${p.ingredients} ${translatedProduct(p, language).name} ${translatedProduct(p, language).ingredients}`
          .toLocaleLowerCase("pt-BR")
          .includes(search.toLocaleLowerCase("pt-BR")),
      );
  }, [menu, category, sub, search, tag, favorites, language]);
  const cartTotal = cart.reduce((sum, i) => {
    const p = menu?.products.find((p) => p.id === i.productId);
    return (
      sum +
      (p
        ? (finalPrice(p, i.variant) +
            i.extras.reduce((a, e) => a + (p.extras[e]?.price || 0), 0)) *
          i.quantity
        : 0)
    );
  }, 0);
  async function service(kind: "waiter" | "bill") {
    if (!menu?.table) {
      notify(
        t(
          "Use o QR Code da sua mesa para solicitar atendimento.",
          "Scan your table QR code to request service.",
          "Escanea el QR de tu mesa para solicitar atención.",
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const result = await api("/api/service", store, { token, kind });
      notify(result.message);
      setDialog(null);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function sendOrder() {
    if (!menu?.table) {
      notify("Use o QR Code da mesa para enviar seu pedido.");
      return;
    }
    setBusy(true);
    if (!orderRequest.current) orderRequest.current = crypto.randomUUID();
    try {
      const result = await api("/api/orders", store, {
        token,
        items: cart,
        notes,
        requestId: orderRequest.current,
      });
      notify(
        `Pedido ${result.id.slice(0, 6).toUpperCase()} enviado! Total: ${money(result.total)}. Nossa equipe vai confirmar o preparo.`,
      );
      setCart([]);
      setNotes("");
      orderRequest.current = "";
      setDialog(null);
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!menu || error)
    return (
      <div className="loading-screen">
        <Coffee size={48} />
        <h1>
          {error ? "Vamos tentar de novo?" : "Preparando uma pausa gostosa…"}
        </h1>
        <p>{error || "Seu cardápio já vai chegar."}</p>
        {error && (
          <button className="primary" onClick={() => setRefresh((n) => n + 1)}>
            Tentar novamente
          </button>
        )}
      </div>
    );
  const config = menu.store.config;
  const roots = menu.categories.filter((c) => !c.parentId);
  const children = menu.categories.filter((c) => c.parentId === category);
  const title =
    category === "home"
      ? t(
          "Escolhidos com carinho",
          "Our house favorites",
          "Favoritos de la casa",
        )
      : category === "favorites"
        ? t("Seus favoritos", "Your favorites", "Tus favoritos")
        : label(
            menu.categories.find((c) => c.id === category)?.name || "Cardápio",
            language,
          );
  return (
    <LanguageContext.Provider value={language}>
      <div
        className="menu-app"
        style={
          {
            "--accent": config.accent,
            "--cream": config.background,
          } as React.CSSProperties
        }
      >
        <a className="skip-link" href="#products">
          Pular para os produtos
        </a>
        <aside className="sidebar">
          <a
            className="brand"
            href={`/?s=${store}`}
            aria-label={`${menu.store.name}, início`}
          >
            <span className="brand-mark">
              {config.logo ? (
                <img src={config.logo} alt="" />
              ) : (
                <Coffee size={29} strokeWidth={1.45} />
              )}
            </span>
            <span>
              <strong>{menu.store.name}</strong>
              <small>um convite à pausa</small>
            </span>
          </a>
          <div className="sidebar-rule" />
          <p className="eyebrow sidebar-label">
            {t("NOSSO CARDÁPIO", "OUR MENU", "NUESTRO MENÚ")}
          </p>
          <nav aria-label="Categorias do cardápio">
            <button
              className={`nav-item ${category === "home" ? "active" : ""}`}
              onClick={() => go("home")}
            >
              <House />
              <span>{t("Início", "Home", "Inicio")}</span>
              {category === "home" && <span className="active-line" />}
            </button>
            {roots.map((c) => {
              const Icon = categoryIcons[c.icon] || Coffee;
              return (
                <div key={c.id}>
                  <button
                    className={`nav-item ${category === c.id ? "active" : ""}`}
                    onClick={() => go(c.id)}
                  >
                    <Icon />
                    <span>{label(c.name, language)}</span>
                    {category === c.id && <ChevronDown size={16} />}
                  </button>
                  {category === c.id && (
                    <div className="nav-sub">
                      <button
                        className={sub === "all" ? "selected" : ""}
                        onClick={() => setSub("all")}
                      >
                        {label("Ver todos", language)}
                      </button>
                      {children.map((child) => (
                        <button
                          key={child.id}
                          className={sub === child.id ? "selected" : ""}
                          onClick={() => setSub(child.id)}
                        >
                          {label(child.name, language)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="nav-divider" />
            <button
              className={`nav-item ${category === "favorites" ? "active" : ""}`}
              onClick={() => go("favorites")}
            >
              <Heart />
              <span>
                {t("Meus favoritos", "My favorites", "Mis favoritos")}
              </span>
              {favorites.length > 0 && (
                <span className="small-count">{favorites.length}</span>
              )}
            </button>
          </nav>
          <div className="sidebar-bottom">
            <div className="care-note">
              <Leaf size={23} />
              <p>
                {t(
                  "Bons ingredientes.",
                  "Good ingredients.",
                  "Buenos ingredientes.",
                )}
                <br />
                <strong>
                  {t(
                    "Boas lembranças.",
                    "Great memories.",
                    "Grandes recuerdos.",
                  )}
                </strong>
              </p>
            </div>
            <a href={`/admin?s=${store}`} className="admin-link">
              <Settings size={15} />
              {t("Administração", "Administration", "Administración")}
            </a>
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <span className="welcome">
              {t(
                "Que bom ter você aqui.",
                "So glad you are here.",
                "Qué bueno tenerte aquí.",
              )}{" "}
              <Sun size={17} />
            </span>
            <div className="topbar-actions">
              {config.languages.length > 1 && (
                <label className="language">
                  <Globe size={17} />
                  <select
                    aria-label="Idioma"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    {config.languages.includes("pt") && (
                      <option value="pt">Português</option>
                    )}
                    {config.languages.includes("en") && (
                      <option value="en">English</option>
                    )}
                    {config.languages.includes("es") && (
                      <option value="es">Español</option>
                    )}
                  </select>
                </label>
              )}
              <span className="table-badge">
                <UtensilsCrossed size={17} />
                {menu.table?.name ||
                  t("Nosso cardápio", "Our menu", "Nuestro menú")}
              </span>
            </div>
          </header>
          <main ref={main} className="menu-main" id="products" tabIndex={-1}>
            {offline && (
              <div className="offline-banner" role="status">
                <WifiOff size={18} />
                Você está vendo uma cópia salva do cardápio. Chamados e pedidos
                voltam quando a conexão retornar.
              </div>
            )}
            {category === "home" && !search && !tag && (
              <section className="hero">
                <div className="hero-copy">
                  <span className="eyebrow">
                    <span className="tiny-line" />
                    {t(
                      "SABORES QUE ACOLHEM",
                      "A LITTLE COMFORT, EVERY DAY",
                      "SABORES QUE ABRAZAN",
                    )}
                  </span>
                  <h1>
                    {t("Sinta-se em", "Make yourself", "Siéntete como en")}
                    <br />
                    <em>{t("casa.", "at home.", "casa.")}</em>
                  </h1>
                  <p>
                    {config.welcomeTranslations?.[language]?.description ||
                      config.description}
                  </p>
                  <button
                    onClick={() => {
                      setSearch("");
                      document
                        .getElementById("menu-heading")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="hero-link"
                  >
                    <Coffee size={19} />
                    {t(
                      "Descubra nossos sabores",
                      "Explore our flavors",
                      "Descubre nuestros sabores",
                    )}
                  </button>
                </div>
                <div className="hero-photo">
                  <img
                    src="/images/cappuccino.webp"
                    alt="Cappuccino cremoso em uma xícara de cerâmica"
                    fetchPriority="high"
                  />
                  <div className="photo-label">
                    <Heart size={17} />
                    <span>
                      {t(
                        "Uma pausa feita para você",
                        "A pause made for you",
                        "Una pausa para ti",
                      )}
                    </span>
                  </div>
                </div>
                <div className="hero-stamp">
                  <Leaf size={21} />
                  <span>
                    {t("feito com", "made with", "hecho con")}
                    <br />
                    <strong>{t("carinho", "care", "cariño")}</strong>
                  </span>
                </div>
              </section>
            )}
            <section className="catalog-section" aria-labelledby="menu-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    {category === "home"
                      ? t(
                          "SUGESTÕES DA CASA",
                          "HOUSE SELECTION",
                          "SELECCIÓN DE LA CASA",
                        )
                      : t(
                          "ESCOLHA SEU FAVORITO",
                          "FIND YOUR FAVORITE",
                          "ELIGE TU FAVORITO",
                        )}
                  </p>
                  <h2 id="menu-heading">
                    {title}
                    <span className="heading-dot">.</span>
                  </h2>
                  <p className="section-description">
                    {category === "home"
                      ? t(
                          "Nossos queridinhos, do primeiro gole à última mordida.",
                          "From the first sip to the last bite.",
                          "Del primer sorbo al último bocado.",
                        )
                      : t(
                          "Ingredientes, tamanhos e preços. Tudo à vista.",
                          "Ingredients, portions and prices. All in one place.",
                          "Ingredientes, tamaños y precios. Todo a la vista.",
                        )}
                  </p>
                </div>
                <div className="search-filter">
                  <label className="search-field">
                    <Search size={20} />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t(
                        "O que você procura?",
                        "What are you craving?",
                        "¿Qué te apetece?",
                      )}
                      aria-label="Buscar produto"
                    />
                    {search && (
                      <button
                        className="clear-search"
                        onClick={() => setSearch("")}
                        aria-label="Limpar busca"
                      >
                        ×
                      </button>
                    )}
                  </label>
                  <button
                    className={`icon-button filter-button ${tag ? "chosen" : ""}`}
                    aria-label="Filtrar preferências alimentares"
                    onClick={() => setDialog("filters")}
                  >
                    <SlidersHorizontal size={20} />
                  </button>
                </div>
              </div>
              <div className="mobile-categories" aria-label="Categorias">
                {[
                  {
                    id: "home",
                    name: t("Destaques", "Highlights", "Destacados"),
                    icon: "coffee",
                  },
                  ...roots,
                  {
                    id: "favorites",
                    name: t("Favoritos", "Favorites", "Favoritos"),
                    icon: "leaf",
                  },
                ].map((c) => (
                  <button
                    className={category === c.id ? "selected" : ""}
                    key={c.id}
                    onClick={() => go(c.id)}
                  >
                    {label(c.name, language)}
                  </button>
                ))}
              </div>
              {children.length > 0 && (
                <div className="subcategory-chips">
                  <button
                    className={sub === "all" ? "selected" : ""}
                    onClick={() => setSub("all")}
                  >
                    {label("Todos", language)}
                  </button>
                  {children.map((c) => (
                    <button
                      key={c.id}
                      className={sub === c.id ? "selected" : ""}
                      onClick={() => setSub(c.id)}
                    >
                      {label(c.name, language)}
                    </button>
                  ))}
                </div>
              )}
              {tag && (
                <button className="tag-clear" onClick={() => setTag("")}>
                  <Leaf size={15} />
                  {tag} · Limpar filtro ×
                </button>
              )}
              {language !== "pt" &&
                filtered.some(
                  (p) => !p.translations?.[language]?.ingredients,
                ) && (
                  <p className="original-note">
                    {t(
                      "",
                      "Product descriptions are provided in Portuguese. Ask our team for assistance.",
                      "Las descripciones de los productos están en portugués. Consulta a nuestro equipo.",
                    )}
                  </p>
                )}
              <div className="product-grid">
                {filtered.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    favored={favorites.includes(p.id)}
                    onFavorite={() => favorite(p.id)}
                    onSpeak={() => speak(p)}
                    onDetail={() => setDetail(p)}
                    cartEnabled={config.features.cart}
                  />
                ))}
              </div>
              {filtered.length === 0 && (
                <div className="empty-state">
                  <Coffee size={42} />
                  <h3>
                    {t(
                      "Nenhum sabor por aqui ainda",
                      "No products here yet",
                      "Aún no hay productos aquí",
                    )}
                  </h3>
                  <p>
                    {search || tag
                      ? "Experimente limpar a busca ou escolher outra preferência."
                      : "Escolha outra categoria para continuar explorando."}
                  </p>
                  <button className="secondary" onClick={() => go("home")}>
                    Ver sugestões da casa
                  </button>
                </div>
              )}
            </section>
            <div className="menu-note">
              <Leaf size={21} />
              <p>
                {config.welcomeTranslations?.[language]?.tagline ||
                  config.tagline}
                <br />
                <small>
                  {t(
                    "Fotos ilustrativas geradas por IA. Informe suas restrições alimentares à equipe.",
                    "Illustrative AI-generated images. Tell our staff about food allergies.",
                    "Fotos ilustrativas generadas por IA. Informa a nuestro equipo sobre tus alergias.",
                  )}
                </small>
              </p>
            </div>
            {config.demo && (
              <p className="demo-note">
                Cardápio de demonstração. Produtos, preços e informações
                alimentares devem ser revisados pelo estabelecimento antes do
                uso.
              </p>
            )}
          </main>
          <footer className="bottom-bar">
            <button className="footer-home" onClick={() => go("home")}>
              <House size={21} />
              <span>{t("Início", "Home", "Inicio")}</span>
            </button>
            <span className="footer-hint">
              {t(
                "Escolha com calma. A casa é sua.",
                "Take your time. Make yourself at home.",
                "Elige con calma. Esta es tu casa.",
              )}
            </span>
            <div className="footer-actions">
              <button onClick={() => setDialog("access")}>
                <Accessibility size={21} />
                <span>
                  {t("Acessibilidade", "Accessibility", "Accesibilidad")}
                </span>
              </button>
              {config.features.cart && (
                <button
                  className="cart-button"
                  onClick={() => setDialog("cart")}
                >
                  <ShoppingBag size={21} />
                  <span>
                    Meu pedido{" "}
                    {cart.length
                      ? `(${cart.reduce((s, i) => s + i.quantity, 0)})`
                      : ""}
                  </span>
                </button>
              )}
              {(config.features.calls || config.features.bill) && (
                <button
                  className="call-button"
                  disabled={offline}
                  onClick={() => setDialog("service")}
                >
                  <Bell size={20} />
                  <span>
                    {t("Chamar atendente", "Call staff", "Llamar al personal")}
                  </span>
                </button>
              )}
            </div>
          </footer>
        </div>
        {toast && (
          <div className="toast" role="status" aria-live="polite">
            <Check size={20} />
            <span>{toast}</span>
            <button aria-label="Fechar mensagem" onClick={() => setToast("")}>
              ×
            </button>
          </div>
        )}
        {dialog === "access" && (
          <Modal
            title={t(
              "Mais conforto para você",
              "Make yourself comfortable",
              "Más comodidad para ti",
            )}
            onClose={() => setDialog(null)}
          >
            <p>
              Ajuste a leitura como preferir. Sua escolha fica salva neste
              aparelho.
            </p>
            <div className="access-row">
              <span>
                <Type />
                Tamanho das letras
              </span>
              <div className="stepper">
                <button
                  aria-label="Diminuir letras"
                  disabled={font <= 1}
                  onClick={() => setFont((n) => Math.max(1, n - 0.1))}
                >
                  <Minus />
                </button>
                <strong>{Math.round(font * 100)}%</strong>
                <button
                  aria-label="Aumentar letras"
                  disabled={font >= 1.4}
                  onClick={() => setFont((n) => Math.min(1.4, n + 0.1))}
                >
                  <Plus />
                </button>
              </div>
            </div>
            <button
              className="access-row full"
              aria-pressed={contrast}
              onClick={() => setContrast((v) => !v)}
            >
              <span>
                <Contrast />
                Alto contraste
              </span>
              <span className={`toggle ${contrast ? "on" : ""}`}>
                <span />
              </span>
            </button>
            <p className="help-text">
              <Volume2 size={17} />
              Toque em “Ouvir” em qualquer produto para ouvir seus ingredientes
              e preços.
            </p>
            <button
              className="secondary full"
              onClick={() => {
                setFont(1);
                setContrast(false);
                speechSynthesis?.cancel();
              }}
            >
              <RotateCcw size={18} />
              Restaurar preferências
            </button>
          </Modal>
        )}
        {dialog === "filters" && (
          <Modal
            title="Preferências alimentares"
            onClose={() => setDialog(null)}
          >
            <p>
              Identificações cadastradas pelo estabelecimento. Em caso de
              alergia, converse com a equipe.
            </p>
            <div className="filter-options">
              {[
                "",
                "Vegano",
                "Vegetariano",
                "Sem glúten",
                "Sem lactose",
                "Sem adição de açúcar",
                "Picante",
              ].map((value) => (
                <button
                  key={value}
                  aria-pressed={tag === value}
                  className={`secondary ${tag === value ? "selected" : ""}`}
                  onClick={() => {
                    setTag(value);
                    setDialog(null);
                    if (category === "home") setCategory("all");
                  }}
                >
                  {value || "Todos os produtos"}
                  {tag === value && <Check size={18} />}
                </button>
              ))}
            </div>
          </Modal>
        )}
        {dialog === "service" && (
          <Modal title="Como podemos ajudar?" onClose={() => setDialog(null)}>
            <p>
              {menu.table
                ? `A solicitação será enviada para ${menu.table.name}.`
                : "Abra o cardápio pelo QR Code da mesa para identificar seu atendimento."}
            </p>
            {config.features.calls && (
              <button
                className="primary full"
                disabled={busy || offline || !menu.table}
                onClick={() => service("waiter")}
              >
                <Bell size={20} />
                Chamar atendente
              </button>
            )}
            {config.features.bill && (
              <button
                className="secondary full"
                disabled={busy || offline || !menu.table}
                onClick={() => service("bill")}
              >
                <ReceiptText size={20} />
                Pedir a conta
              </button>
            )}
          </Modal>
        )}
        {detail && (
          <ProductDetail
            key={detail.id}
            product={menu.products.find((p) => p.id === detail.id) || detail}
            cartEnabled={config.features.cart}
            extrasEnabled={config.features.extras}
            notesEnabled={config.features.notes}
            suggestions={
              config.features.suggestions
                ? menu.products
                    .filter(
                      (p) =>
                        p.id !== detail.id &&
                        p.available &&
                        p.categoryId.split("-")[0] !==
                          detail.categoryId.split("-")[0] &&
                        inSchedule(p, config.timezone),
                    )
                    .slice(0, 3)
                : []
            }
            onSuggest={setDetail}
            onClose={() => setDetail(null)}
            onAdd={(item) => {
              setCart((old) => [...old, item]);
              orderRequest.current = "";
              setToast("Produto adicionado ao seu pedido.");
              setDetail(null);
            }}
            onSpeak={() => speak(detail)}
          />
        )}
        {dialog === "cart" && (
          <Modal title="Seu pedido" onClose={() => setDialog(null)} wide>
            {cart.length === 0 ? (
              <div className="empty-state">
                <ShoppingBag size={38} />
                <p>Seu pedido está vazio. Escolha algo gostoso no cardápio.</p>
              </div>
            ) : (
              <>
                <p>
                  {menu.table?.name ||
                    "Abra o QR Code da mesa para enviar seu pedido."}
                </p>
                {cart.map((i, index) => {
                  const p = menu.products.find((p) => p.id === i.productId);
                  return (
                    <div key={index} className="cart-row">
                      <div>
                        <strong>{p?.name || "Produto removido"}</strong>
                        <small>
                          {p?.variants[i.variant]?.name} · {i.quantity}{" "}
                          unidade(s)
                        </small>
                        {i.notes && <small>{i.notes}</small>}
                        {!p?.available && (
                          <span className="unavailable-text">
                            Indisponível — remova do pedido
                          </span>
                        )}
                      </div>
                      <div>
                        <strong>
                          {p
                            ? money(
                                (finalPrice(p, i.variant) +
                                  i.extras.reduce(
                                    (s, e) => s + (p.extras[e]?.price || 0),
                                    0,
                                  )) *
                                  i.quantity,
                              )
                            : "—"}
                        </strong>
                        <button
                          className="icon-button"
                          aria-label={`Remover ${p?.name}`}
                          onClick={() => {
                            setCart((old) => old.filter((_, n) => n !== index));
                            orderRequest.current = "";
                          }}
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {config.features.notes && (
                  <label className="field">
                    Observação do pedido
                    <textarea
                      value={notes}
                      maxLength={500}
                      onChange={(e) => {
                        setNotes(e.target.value);
                        orderRequest.current = "";
                      }}
                      placeholder="Algo que precisamos saber?"
                    />
                  </label>
                )}
                <div className="total-row">
                  <span>Total</span>
                  <strong>{money(cartTotal)}</strong>
                </div>
                <button
                  className="primary full"
                  disabled={busy || offline || !menu.table}
                  onClick={sendOrder}
                >
                  {busy ? "Enviando…" : "Enviar pedido para a equipe"}
                </button>
                <p className="help-text">
                  A equipe confirmará a disponibilidade e o preparo. O pagamento
                  será feito no estabelecimento.
                </p>
              </>
            )}
          </Modal>
        )}
        {idle && config.features.presentation && (
          <div
            className="presentation"
            onClick={() => {
              lastInteraction.current = Date.now();
              setIdle(false);
            }}
          >
            <img src="/images/chocolate-cake.webp" alt="" />
            <div>
              <Coffee size={54} />
              <h1>{menu.store.name}</h1>
              <p>
                {config.welcomeTranslations?.[language]?.tagline ||
                  config.tagline}
              </p>
              <button className="primary">Toque para ver o cardápio</button>
            </div>
          </div>
        )}
      </div>
    </LanguageContext.Provider>
  );
}
function ProductCard({
  product: original,
  favored,
  onFavorite,
  onSpeak,
  onDetail,
  cartEnabled,
}: {
  product: Product;
  favored: boolean;
  onFavorite: () => void;
  onSpeak: () => void;
  onDetail: () => void;
  cartEnabled: boolean;
}) {
  const language = useContext(LanguageContext),
    p = translatedProduct(original, language),
    tr = (v: string) => label(v, language);
  const [variant, setVariant] = useState(0);
  const v = p.variants[variant] ? variant : 0;
  return (
    <article className={`product-card ${!p.available ? "sold-out" : ""}`}>
      <div className="product-photo">
        <button
          className="photo-open"
          onClick={onDetail}
          aria-label={`Ver detalhes de ${p.name}`}
        >
          <img
            src={p.image || "/images/cappuccino.webp"}
            alt={p.name}
            loading="lazy"
          />
        </button>
        {p.promotion > 0 && (
          <span className="product-ribbon">
            {p.promotion}% de carinho a mais
          </span>
        )}
        {p.tags.includes("Vegano") && (
          <span className="vegan-ribbon">
            <Leaf size={14} />
            Vegano
          </span>
        )}
        <button
          className={`favorite ${favored ? "is-favorite" : ""}`}
          aria-label={`${favored ? "Remover" : "Adicionar"} ${p.name} ${favored ? "dos" : "aos"} favoritos`}
          aria-pressed={favored}
          onClick={onFavorite}
        >
          <Heart size={20} fill={favored ? "currentColor" : "none"} />
        </button>
        {!p.available && (
          <span className="sold-label">{tr("Esgotado por hoje")}</span>
        )}
      </div>
      <div className="product-copy">
        <div className="product-title">
          <h3>{p.name}</h3>
        </div>
        <p className="product-description">{p.description}</p>
        <p className="ingredients">
          <strong>{tr("Ingredientes:")}</strong> {p.ingredients}
        </p>
        <p className="allergens">{p.allergens}</p>
        {p.tags.length > 0 && (
          <div className="dietary-tags">
            {p.tags.map((tag) => (
              <span key={tag}>
                {tag === "Vegano" && <Leaf size={12} />} {tr(tag)}
              </span>
            ))}
          </div>
        )}
        <div className="product-pricing">
          <label className="portion">
            {p.variants.length > 1 ? (
              <>
                <span className="sr-only">Tamanho de {p.name}</span>
                <select
                  value={v}
                  onChange={(e) => setVariant(Number(e.target.value))}
                >
                  {p.variants.map((v, i) => (
                    <option key={i} value={i}>
                      {portion(v.name, language)}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <span>{portion(p.variants[0].name, language)}</span>
            )}
          </label>
          <div className="price">
            {p.promotion > 0 && <del>{money(p.variants[v].price)}</del>}
            <strong>{money(finalPrice(p, v))}</strong>
          </div>
        </div>
        <div className="card-actions">
          <button onClick={onSpeak}>
            <Volume2 size={17} />
            {tr("Ouvir")}
          </button>
          <button disabled={!p.available} onClick={onDetail}>
            {cartEnabled ? (
              <>
                <Plus size={18} />
                {tr("Adicionar")}
              </>
            ) : (
              tr("Ver detalhes")
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
function ProductDetail({
  product: original,
  cartEnabled,
  extrasEnabled,
  notesEnabled,
  suggestions,
  onSuggest,
  onClose,
  onAdd,
  onSpeak,
}: {
  product: Product;
  cartEnabled: boolean;
  extrasEnabled: boolean;
  notesEnabled: boolean;
  suggestions: Product[];
  onSuggest: (p: Product) => void;
  onClose: () => void;
  onAdd: (item: CartItem) => void;
  onSpeak: () => void;
}) {
  const language = useContext(LanguageContext),
    p = translatedProduct(original, language),
    tr = (v: string) => label(v, language);
  const [variant, setVariant] = useState(0),
    [extras, setExtras] = useState<number[]>([]),
    [quantity, setQuantity] = useState(1),
    [notes, setNotes] = useState("");
  const total =
    (finalPrice(p, variant) +
      extras.reduce((s, i) => s + p.extras[i].price, 0)) *
    quantity;
  return (
    <Modal title={p.name} onClose={onClose} wide>
      <div className="detail-layout">
        <img className="detail-image" src={p.image} alt={p.name} />
        <div>
          <p>{p.description}</p>
          <h3>{tr("Feito com")}</h3>
          <p>{p.ingredients}</p>
          <p className="allergen-box">
            <strong>{tr("Alergênicos")}</strong>
            <br />
            {p.allergens}
          </p>
          <button className="secondary" onClick={onSpeak}>
            <Volume2 size={18} />
            {tr("Ouvir descrição")}
          </button>
        </div>
      </div>
      <fieldset className="variant-options">
        <legend>{tr("Tamanho ou porção")}</legend>
        {p.variants.map((v, i) => (
          <label key={i}>
            <input
              type="radio"
              name="variant"
              checked={variant === i}
              onChange={() => setVariant(i)}
            />
            <span>{portion(v.name, language)}</span>
            <strong>{money(finalPrice(p, i))}</strong>
          </label>
        ))}
      </fieldset>
      {cartEnabled && (
        <>
          {extrasEnabled && p.extras.length > 0 && (
            <fieldset className="variant-options">
              <legend>{tr("Adicionais")}</legend>
              {p.extras.map((v, i) => (
                <label key={i}>
                  <input
                    type="checkbox"
                    checked={extras.includes(i)}
                    onChange={() =>
                      setExtras((old) =>
                        old.includes(i)
                          ? old.filter((x) => x !== i)
                          : [...old, i],
                      )
                    }
                  />
                  <span>{portion(v.name, language)}</span>
                  <strong>+ {money(v.price)}</strong>
                </label>
              ))}
            </fieldset>
          )}
          {notesEnabled && (
            <label className="field">
              Observações
              <textarea
                value={notes}
                maxLength={300}
                placeholder="Ex.: retirar cebola"
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          )}
          <div className="detail-bottom">
            <div className="stepper">
              <button
                aria-label="Diminuir quantidade"
                disabled={quantity === 1}
                onClick={() => setQuantity((n) => n - 1)}
              >
                <Minus />
              </button>
              <strong>{quantity}</strong>
              <button
                aria-label="Aumentar quantidade"
                disabled={quantity === 20}
                onClick={() => setQuantity((n) => n + 1)}
              >
                <Plus />
              </button>
            </div>
            <button
              className="primary"
              disabled={!p.available}
              onClick={() =>
                onAdd({ productId: p.id, variant, extras, quantity, notes })
              }
            >
              <Plus size={18} />
              {tr("Adicionar ao pedido")} · {money(total)}
            </button>
          </div>
        </>
      )}
      {suggestions.length > 0 && (
        <section className="pairing-section">
          <h3>{tr("Sugestões para acompanhar")}</h3>
          <div className="pairing-list">
            {suggestions.map((item) => (
              <button key={item.id} onClick={() => onSuggest(item)}>
                <img src={item.image} alt="" />
                <span>
                  {translatedProduct(item, language).name}
                  <small>{money(finalPrice(item))}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {!p.available && (
        <p role="status" className="unavailable-text">
          Esgotado por hoje. Escolha outro produto do cardápio.
        </p>
      )}
    </Modal>
  );
}
