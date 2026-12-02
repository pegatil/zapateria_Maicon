/* ---------- Helpers compartidos ---------- */
const SIZES = ["25 cm", "26 cm", "27 cm", "28 cm"];

// Correo que recibe los mensajes del formulario de contacto (pon el tuyo)
const CONTACT_EMAIL = "tucorreo@ejemplo.com";

// Stock por talla: siempre un objeto con todas las tallas y enteros >= 0
function normStock(stock) {
  const out = {};
  SIZES.forEach((s) => {
    const n = Math.floor(Number(stock && stock[s]));
    out[s] = Number.isFinite(n) && n > 0 ? n : 0;
  });
  return out;
}
const getStock = (shoe, size) => (shoe && shoe.stock && shoe.stock[size]) || 0;
const totalStock = (shoe) => SIZES.reduce((sum, s) => sum + getStock(shoe, s), 0);

// Escapa texto antes de meterlo en innerHTML (evita inyección XSS)
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

// Minúsculas sin acentos, para búsquedas
const norm = (s) =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const DEFAULT_CATEGORIES = [
  { id: "mocasin", label: "Mocasines y Derby", tone: "#5A3E28", imageUrl: "" },
  { id: "bota", label: "Botas y Chelsea", tone: "#1F1E1C", imageUrl: "" },
  { id: "sandalia", label: "Sandalias", tone: "#B99B78", imageUrl: "" }
];

const DEFAULT_SHOES = [
  {
    id: "mocasin-solis", name: "Mocasín Solís", category: "mocasin", featured: true, price: 3450,
    images: ["", "", ""], tone: "#5A3E28",
    stock: { "25 cm": 3, "26 cm": 6, "27 cm": 4, "28 cm": 2 },
    note: "Piel lisa espresso · Suela de cuero",
    description: "Confeccionado a mano en piel plena flor color espresso con costura visible en el empeine. Su suela de cuero curtido al vegetal ofrece un paso firme y elegante tanto en oficina como en salidas casuales."
  },
  {
    id: "bota-montana", name: "Bota Montaña", category: "bota", featured: true, price: 4290,
    images: ["", "", ""], tone: "#1F1E1C",
    stock: { "25 cm": 2, "26 cm": 5, "27 cm": 0, "28 cm": 3 },
    note: "Piel negra mate · Suela vibram ligera",
    description: "Bota de caña media en piel negra mate con soporte estructurado en el talón y suela ligera de alto agarre. Pensada para días lluviosos, caminatas urbanas y cambios de clima."
  },
  {
    id: "sandalia-bruma", name: "Sandalia Bruma", category: "sandalia", featured: true, price: 2680,
    images: ["", "", ""], tone: "#B99B78",
    stock: { "25 cm": 4, "26 cm": 6, "27 cm": 5, "28 cm": 3 },
    note: "Piel arena · Plantilla anatómica",
    description: "Tiras amplias de piel suave en tono arena que abrazan el pie sin presionar. Incorpora plantilla anatómica acolchada para mantener comodidad prolongada en jornadas cálidas."
  },
  {
    id: "derby-sereno", name: "Derby Sereno", category: "mocasin", featured: false, price: 3690,
    images: ["", "", ""], tone: "#8C6239",
    stock: { "25 cm": 0, "26 cm": 4, "27 cm": 3, "28 cm": 1 },
    note: "Piel cognac · Acabado encerado",
    description: "Clásico derby de cordones abiertos en tono cognac con ligero brillo encerado. Combina facilidad de ajuste en el empeine con una silueta limpia y atemporal."
  },
  {
    id: "chelsea-clara", name: "Chelsea Clara", category: "bota", featured: false, price: 4150,
    images: ["", "", ""], tone: "#CFC5B6",
    stock: { "25 cm": 3, "26 cm": 2, "27 cm": 4, "28 cm": 0 },
    note: "Piel hueso · Elástico lateral limpio",
    description: "Bota chelsea en piel tono hueso con paneles laterales elásticos de alta tensión y tiradores discretos. Aporta luz y contraste sutil a conjuntos neutros."
  },
  {
    id: "mule-alba", name: "Mule Alba", category: "sandalia", featured: false, price: 2890,
    images: ["", "", ""], tone: "#7A6A58",
    stock: { "25 cm": 5, "26 cm": 5, "27 cm": 2, "28 cm": 3 },
    note: "Ante suave · Diseño destalonado",
    description: "Silueta destalonada en ante suave con forro interior transpirable. Fácil de calzar y quitar, ideal para transiciones rápidas entre interiores y exteriores."
  }
];

// Claves propias de este proyecto (antes "atelier_vera_*" podía chocar con otros proyectos)
const DB_KEYS = {
  categories: "zapateria_martinez_categories_v1",
  shoes: "zapateria_martinez_shoes_v1",
  cart: "zapateria_martinez_cart_v1",
  theme: "zapateria_martinez_theme"
};

/* ---------- localStorage seguro ---------- */
function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

// Devuelve true si guardó, false si falló (cuota llena, modo privado, etc.)
function safeSet(key, value) {
  try {
    localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function readList(key, fallback) {
  try {
    const parsed = JSON.parse(safeGet(key));
    return Array.isArray(parsed) ? parsed : [...fallback];
  } catch {
    return [...fallback];
  }
}

function getCategoriesDB() {
  return readList(DB_KEYS.categories, DEFAULT_CATEGORIES);
}

function saveCategoriesDB(categories) {
  return safeSet(DB_KEYS.categories, categories);
}

function getShoesDB() {
  return readList(DB_KEYS.shoes, DEFAULT_SHOES).map((item) => {
    const imgs = Array.isArray(item.images) ? [...item.images] : [];
    if (item.imageUrl && !imgs[0]) imgs[0] = item.imageUrl;
    while (imgs.length < 3) imgs.push("");
    return {
      ...item,
      images: imgs.slice(0, 3),
      stock: normStock(item.stock || (DEFAULT_SHOES.find((d) => d.id === item.id) || {}).stock),
      description:
        item.description ||
        `${item.note || "Piel seleccionada"}. Diseñado con horma equilibrada y acabados cuidados para uso cotidiano.`
    };
  });
}

function saveShoesDB(shoes) {
  return safeSet(DB_KEYS.shoes, shoes);
}

function resetDatabase() {
  try {
    localStorage.removeItem(DB_KEYS.categories);
    localStorage.removeItem(DB_KEYS.shoes);
  } catch { /* sin acceso a localStorage */ }
}
