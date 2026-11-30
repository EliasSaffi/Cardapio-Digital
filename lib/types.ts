export type Variant = { name: string; price: number };
export type Product = {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  ingredients: string;
  allergens: string;
  tags: string[];
  image: string;
  variants: Variant[];
  extras: Variant[];
  available: boolean;
  featured: boolean;
  promotion: number;
  sort: number;
  startTime: string;
  endTime: string;
  translations?: Record<
    string,
    {
      name: string;
      description: string;
      ingredients: string;
      allergens: string;
    }
  >;
};
export type Category = {
  id: string;
  parentId: string | null;
  name: string;
  icon: string;
  sort: number;
  active: boolean;
};
export type Features = {
  calls: boolean;
  bill: boolean;
  cart: boolean;
  extras: boolean;
  notes: boolean;
  suggestions: boolean;
  presentation: boolean;
};
export type Config = {
  tagline: string;
  description: string;
  logo: string;
  accent: string;
  background: string;
  currency: string;
  timezone: string;
  demo: boolean;
  idleMinutes: number;
  features: Features;
  languages: string[];
  welcomeTranslations?: Record<
    string,
    { description: string; tagline: string }
  >;
};
export type Menu = {
  store: {
    id: string;
    slug: string;
    name: string;
    config: Config;
    revision: number;
  };
  categories: Category[];
  products: Product[];
  table: { id: string; name: string } | null;
};
export type CartItem = {
  productId: string;
  variant: number;
  extras: number[];
  quantity: number;
  notes: string;
};
export const money = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    n / 100,
  );
export const finalPrice = (p: Product, index = 0) =>
  Math.round(((p.variants[index]?.price ?? 0) * (100 - p.promotion)) / 100);
export function inSchedule(
  p: Pick<Product, "startTime" | "endTime">,
  timezone = "America/Sao_Paulo",
  now = new Date(),
) {
  if (!p.startTime || !p.endTime || p.startTime === p.endTime) return true;
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return p.startTime < p.endTime
    ? time >= p.startTime && time < p.endTime
    : time >= p.startTime || time < p.endTime;
}
