import type { Product } from "./types";
const labels: Record<string, [string, string]> = {
  Bebidas: ["Drinks", "Bebidas"],
  Doces: ["Sweets", "Dulces"],
  Lanches: ["Snacks", "Bocadillos"],
  Veganos: ["Vegan", "Veganos"],
  "Sucos naturais": ["Fresh juices", "Jugos naturales"],
  Refrigerantes: ["Soft drinks", "Refrescos"],
  Cafés: ["Coffee", "Cafés"],
  Cappuccinos: ["Cappuccinos", "Capuchinos"],
  Chás: ["Tea", "Tés"],
  Águas: ["Water", "Agua"],
  "Milk-shakes": ["Milkshakes", "Batidos"],
  "Doces caseiros": ["Homemade sweets", "Dulces caseros"],
  "Doces especiais": ["Special sweets", "Dulces especiales"],
  "Bolos e tortas": ["Cakes and pies", "Pasteles y tartas"],
  Sorvetes: ["Ice cream", "Helados"],
  Brigadeiros: ["Brigadeiros", "Brigadeiros"],
  Sobremesas: ["Desserts", "Postres"],
  "Sanduíches naturais": ["Fresh sandwiches", "Sándwiches frescos"],
  Salgados: ["Savory pastries", "Salados"],
  Porções: ["Sharing portions", "Porciones"],
  "Doces veganos": ["Vegan sweets", "Dulces veganos"],
  "Salgados veganos": ["Vegan pastries", "Salados veganos"],
  "Lanches veganos": ["Vegan snacks", "Bocadillos veganos"],
  "Bebidas veganas": ["Vegan drinks", "Bebidas veganas"],
  "Sobremesas veganas": ["Vegan desserts", "Postres veganos"],
  Vegano: ["Vegan", "Vegano"],
  Vegetariano: ["Vegetarian", "Vegetariano"],
  "Sem glúten": ["Gluten-free", "Sin gluten"],
  "Sem lactose": ["Lactose-free", "Sin lactosa"],
  "Sem adição de açúcar": ["No added sugar", "Sin azúcar añadido"],
  Picante: ["Spicy", "Picante"],
  Todos: ["All", "Todos"],
  "Ver todos": ["View all", "Ver todos"],
  "Ingredientes:": ["Ingredients:", "Ingredientes:"],
  Ouvir: ["Listen", "Escuchar"],
  "Ver detalhes": ["View details", "Ver detalles"],
  Adicionar: ["Add", "Añadir"],
  "Feito com": ["Ingredients", "Ingredientes"],
  Alergênicos: ["Allergens", "Alérgenos"],
  "Ouvir descrição": ["Listen to description", "Escuchar descripción"],
  "Tamanho ou porção": ["Size or portion", "Tamaño o porción"],
  Adicionais: ["Extras", "Extras"],
  Observações: ["Notes", "Observaciones"],
  "Esgotado por hoje": ["Sold out today", "Agotado por hoy"],
  "Adicionar ao pedido": ["Add to order", "Añadir al pedido"],
  "Sugestões para acompanhar": ["Pair it with", "Para acompañar"],
};
export function label(value: string, lang: string) {
  return lang === "pt"
    ? value
    : labels[value]?.[lang === "es" ? 1 : 0] || value;
}
export function translatedProduct(p: Product, lang: string): Product {
  const translation = p.translations?.[lang];
  if (!translation) return p;
  return {
    ...p,
    name: translation.name || p.name,
    description: translation.description || p.description,
    ingredients: translation.ingredients || p.ingredients,
    allergens: translation.allergens || p.allergens,
  };
}
export function portion(value: string, lang: string) {
  if (lang === "pt") return value;
  return value
    .replace("Fatia", lang === "es" ? "Porción" : "Slice")
    .replace("unidades", lang === "es" ? "unidades" : "pieces")
    .replace("Unidade", lang === "es" ? "Unidad" : "Single")
    .replace("Duplo", lang === "es" ? "Doble" : "Double");
}
const food: Record<string, [string, string, string, string, string, string]> = {
  cappuccino: [
    "House cappuccino",
    "Cappuccino de la casa",
    "A warm pause in your day.",
    "Una pausa calentita en tu día.",
    "Espresso coffee, whole milk, milk foam and cinnamon.",
    "Café espresso, leche entera, espuma de leche y canela.",
  ],
  "chocolate-cake": [
    "Chocolate cake",
    "Pastel de chocolate",
    "Soft inside, with a generous chocolate topping.",
    "Suave por dentro, con una generosa cobertura.",
    "Wheat flour, cocoa, eggs, milk, butter, sugar and chocolate.",
    "Harina de trigo, cacao, huevos, leche, mantequilla, azúcar y chocolate.",
  ],
  "x-bacon": [
    "Artisan bacon cheeseburger",
    "Hamburguesa artesanal con bacon",
    "A taste of home in every layer.",
    "Sabor de casa en cada capa.",
    "Brioche bun, beef burger, cheese, bacon, lettuce, tomato and mayonnaise.",
    "Pan brioche, hamburguesa de ternera, queso, bacon, lechuga, tomate y mayonesa.",
  ],
  "orange-juice": [
    "Fresh orange juice",
    "Jugo natural de naranja",
    "Freshly squeezed, simply delicious.",
    "Exprimido al momento, así de sencillo.",
    "Fresh oranges. No added sugar in the base recipe.",
    "Naranjas naturales. Sin azúcar añadido en la receta base.",
  ],
  "vegan-burger": [
    "Chickpea burger",
    "Hamburguesa de garbanzos",
    "Plant-based, colorful and full of flavor.",
    "Vegetal, colorida y llena de sabor.",
    "Vegan bun, chickpea patty, lettuce, tomato and plant-based sauce.",
    "Pan vegano, hamburguesa de garbanzos, lechuga, tomate y salsa vegetal.",
  ],
  brigadeiro: [
    "Traditional brigadeiros",
    "Brigadeiros tradicionales",
    "A Brazilian classic, made with care.",
    "El clásico brasileño, hecho con cariño.",
    "Condensed milk, butter, cocoa and chocolate sprinkles.",
    "Leche condensada, mantequilla, cacao y fideos de chocolate.",
  ],
  "natural-sandwich": [
    "Fresh chicken sandwich",
    "Sándwich fresco de pollo",
    "Light and fresh, from bread to filling.",
    "Ligero y fresco, del pan al relleno.",
    "Whole-wheat bread, shredded chicken, carrot, lettuce and mayonnaise.",
    "Pan integral, pollo desmenuzado, zanahoria, lechuga y mayonesa.",
  ],
  coxinha: [
    "Chicken coxinha",
    "Coxinha de pollo",
    "Crispy outside, with a well-seasoned filling.",
    "Crujiente por fuera, con un relleno bien sazonado.",
    "Wheat flour, chicken broth, shredded chicken, onion, tomato and vegetable oil.",
    "Harina de trigo, caldo de pollo, pollo desmenuzado, cebolla, tomate y aceite vegetal.",
  ],
  milkshake: [
    "Chocolate milkshake",
    "Batido de chocolate",
    "Creamy and chilled, to sweeten your break.",
    "Cremoso y frío para endulzar tu pausa.",
    "Whole milk, chocolate ice cream and chocolate sauce.",
    "Leche entera, helado de chocolate y sirope de chocolate.",
  ],
  espresso: [
    "Espresso coffee",
    "Café espresso",
    "Intense aroma, freshly prepared.",
    "Aroma intenso, preparado al momento.",
    "Roasted ground coffee and filtered water.",
    "Café tostado y molido y agua filtrada.",
  ],
  "cheese-bread": [
    "Warm cheese bread",
    "Pan de queso calentito",
    "Golden outside, soft inside.",
    "Dorado por fuera, suave por dentro.",
    "Cassava starch, cheese, milk, eggs, oil and salt.",
    "Almidón de yuca, queso, leche, huevos, aceite y sal.",
  ],
  "vegan-brownie": [
    "Vegan walnut brownie",
    "Brownie vegano con nueces",
    "Intense chocolate, irresistible texture.",
    "Chocolate intenso, textura irresistible.",
    "Wheat flour, cocoa, dairy-free chocolate, vegetable oil, sugar, walnuts and water.",
    "Harina de trigo, cacao, chocolate sin leche, aceite vegetal, azúcar, nueces y agua.",
  ],
};
export function seedTranslation(p: Product) {
  const f = food[p.id];
  if (!f) return undefined;
  function allergens(lang: string) {
    const en: Record<string, string> = {
      Contém: "Contains",
      "Pode conter": "May contain",
      leite: "milk",
      glúten: "gluten",
      ovos: "eggs",
      soja: "soy",
      castanhas: "tree nuts",
      nozes: "walnuts",
      " e ": " and ",
      " por contato cruzado": " due to cross-contact",
      "Preparo em ambiente compartilhado. Consulte nossa equipe.":
        "Prepared in a shared kitchen. Ask our staff.",
      "Preparo em ambiente compartilhado.": "Prepared in a shared kitchen.",
      "Pode haver contato cruzado no preparo. Consulte nossa equipe.":
        "Cross-contact may occur during preparation. Ask our staff.",
      "Ambiente compartilhado com": "Shared kitchen with",
    };
    const es: Record<string, string> = {
      Contém: "Contiene",
      "Pode conter": "Puede contener",
      leite: "leche",
      glúten: "gluten",
      ovos: "huevos",
      soja: "soja",
      castanhas: "frutos secos",
      nozes: "nueces",
      " e ": " y ",
      " por contato cruzado": " por contacto cruzado",
      "Preparo em ambiente compartilhado. Consulte nossa equipe.":
        "Preparado en cocina compartida. Consulta al equipo.",
      "Preparo em ambiente compartilhado.": "Preparado en cocina compartida.",
      "Pode haver contato cruzado no preparo. Consulte nossa equipe.":
        "Puede existir contacto cruzado en la preparación. Consulta al equipo.",
      "Ambiente compartilhado com": "Cocina compartida con",
    };
    const dictionary = lang === "es" ? es : en;
    let result = p.allergens;
    for (const [a, b] of Object.entries(dictionary).sort(
      (a, b) => b[0].length - a[0].length,
    ))
      result = result.split(a).join(b);
    return result;
  }
  return {
    en: {
      name: f[0],
      description: f[2],
      ingredients: f[4],
      allergens: allergens("en"),
    },
    es: {
      name: f[1],
      description: f[3],
      ingredients: f[5],
      allergens: allergens("es"),
    },
  };
}
