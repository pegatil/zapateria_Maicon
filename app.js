const root = document.documentElement;
let cart = loadCart();
let toastTimer, lastFocus, searchBound = false;

/* ---------- Tema claro / oscuro ---------- */
function applyTheme(theme) {
  root.dataset.theme = theme;
  const btn = document.getElementById("themeBtn");
  if (btn) {
    btn.textContent = theme === "dark" ? "☀" : "☾";
    btn.setAttribute("aria-label", theme === "dark" ? "Activar modo claro" : "Activar modo oscuro");
  }
}

function initTheme() {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  applyTheme(safeGet(DB_KEYS.theme) || (mq.matches ? "dark" : "light"));
  mq.addEventListener("change", (e) => {
    if (!safeGet(DB_KEYS.theme)) applyTheme(e.matches ? "dark" : "light");
  });
}
initTheme();

/* ---------- Carrito ---------- */
function loadCart() {
  try {
    const raw = JSON.parse(safeGet(DB_KEYS.cart));
    return Array.isArray(raw) ? raw.filter((i) => i && i.id && i.qty > 0) : [];
  } catch {
    return [];
  }
}

function saveCart() {
  safeSet(DB_KEYS.cart, cart);
}

// Alinea el carrito con el catálogo: quita zapatos borrados y actualiza precios/nombres
function syncCart() {
  const byId = Object.fromEntries(getShoesDB().map((s) => [s.id, s]));
  const snap = () => JSON.stringify(cart.map((i) => [i.id, i.size, i.qty]));
  const before = snap();
  cart = cart
    .filter((i) => byId[i.id] && getStock(byId[i.id], i.size) > 0)
    .map((i) => {
      const s = byId[i.id];
      return { ...i, qty: Math.min(i.qty, getStock(s, i.size)), name: s.name, price: s.price, tone: s.tone, images: getShoeImages(s) };
    });
  saveCart();
  updateBagCounter();
  return before !== snap(); // true si el carrito se ajustó al stock
}

function formatPrice(amount) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency", currency: "MXN", maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

/* ---------- Imágenes (seguras) ---------- */
const VIEWS = ["", "transform:rotate(-6deg) scaleX(-1)", "transform:rotate(4deg)"];

function safeColor(c) {
  return /^#[0-9a-f]{3,8}$/i.test(c || "") ? c : "#8C6239";
}

function shoeGraphic(color, view = 0) {
  return `<svg viewBox="0 0 260 170" fill="none" aria-hidden="true" style="${VIEWS[view] || ""}">
    <ellipse class="sh-ground" cx="130" cy="142" rx="82" ry="6"/>
    <rect class="sh-sole" x="44" y="124" width="174" height="12" rx="6"/>
    <path d="M54 124C54 102 68 82 94 74L134 62C146 58 156 66 164 80L180 106C190 112 204 114 216 116V124H54Z" fill="${safeColor(color)}"/>
    <path class="sh-lace" d="M128 65L154 106" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>
  </svg>`;
}

function renderSingleMedia(url, alt, tone, view = 0) {
  const u = (url || "").trim();
  if (!u || /^(javascript|vbscript|data):/i.test(u)) return shoeGraphic(tone, view);
  return `<img src="${esc(u)}" alt="${esc(alt)}" loading="lazy" data-tone="${esc(safeColor(tone))}" data-view="${view}">`;
}

// Si una imagen no carga, se cambia por el dibujo (sin onerror inline)
document.addEventListener("error", (e) => {
  const img = e.target;
  if (img.tagName === "IMG" && img.dataset.tone) {
    img.outerHTML = shoeGraphic(img.dataset.tone, Number(img.dataset.view) || 0);
  }
}, true);

function getShoeImages(item) {
  const urls = Array.isArray(item.images) ? [...item.images] : [];
  if (item.imageUrl && !urls[0]) urls[0] = item.imageUrl;
  while (urls.length < 3) urls.push("");
  return urls.slice(0, 3);
}

function renderShoeVisual(item) {
  return renderSingleMedia(getShoeImages(item)[0], item.name, item.tone, 0);
}

/* ---------- Toast ---------- */
function showToast(message) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* ---------- Cabecera: botón de tema y menú móvil ---------- */
/* ---------- Menú lateral izquierdo (tablet y teléfono) ---------- */
function setNav(open) {
  const nav = document.getElementById("mainNav");
  if (!nav || nav.classList.contains("open") === open) return;
  nav.classList.toggle("open", open);
  document.getElementById("navBackdrop")?.classList.toggle("open", open);
  const btn = document.querySelector(".menu-btn");
  btn?.setAttribute("aria-expanded", String(open));
  btn?.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  document.body.classList.toggle("no-scroll", open);
  if (open) nav.querySelector("button, a")?.focus();
  else btn?.focus();
}

// La barra de clases/buscador se esconde al bajar; solo queda fija la barra superior
function setBarHeight() {
  const bar = document.querySelector(".shoe-bar-wrap");
  root.style.setProperty("--bar-h", (bar ? bar.offsetHeight : 0) + "px");
}

function initHeader() {
  const inner = document.querySelector(".nav-inner");
  const nav = inner?.querySelector("nav");
  if (!inner || !nav || document.getElementById("themeBtn")) return;

  nav.id = "mainNav";
  const actions = document.createElement("div");
  actions.className = "nav-actions";

  const themeBtn = document.createElement("button");
  themeBtn.type = "button";
  themeBtn.id = "themeBtn";
  themeBtn.className = "icon-btn";
  themeBtn.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    safeSet(DB_KEYS.theme, next);
    applyTheme(next);
  });

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "icon-btn menu-btn";
  menuBtn.textContent = "☰";
  menuBtn.setAttribute("aria-label", "Abrir menú");
  menuBtn.setAttribute("aria-controls", "mainNav");
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.addEventListener("click", () => setNav(!nav.classList.contains("open")));

  const head = document.createElement("div");
  head.className = "nav-drawer-head";
  head.innerHTML = `<span class="nav-drawer-title">Menú</span><button type="button" class="close-btn" aria-label="Cerrar menú">✕</button>`;
  head.querySelector("button").addEventListener("click", () => setNav(false));
  nav.prepend(head);

  const backdrop = document.createElement("div");
  backdrop.id = "navBackdrop";
  backdrop.className = "nav-backdrop";
  backdrop.addEventListener("click", () => setNav(false));
  inner.closest("header").appendChild(backdrop);

  window.matchMedia("(min-width:1025px)").addEventListener("change", (e) => e.matches && setNav(false));
  window.addEventListener("resize", setBarHeight);
  document.fonts?.ready.then(setBarHeight);

  actions.append(themeBtn, document.getElementById("bagBtn"));
  inner.prepend(menuBtn); // botón del menú a la izquierda
  inner.appendChild(actions);
  applyTheme(root.dataset.theme || "light");
}

/* ---------- Barra de clases + buscador ---------- */
function renderShoeBar() {
  const bar = document.getElementById("shoeBar");
  if (!bar) return;

  const tipo = new URLSearchParams(window.location.search).get("tipo") || "todos";
  const onCollection = !!document.getElementById("collectionGrid");
  const pill = (id, label) =>
    `<a href="coleccion.html?tipo=${encodeURIComponent(id)}" data-tipo="${esc(id)}" class="shoe-pill ${onCollection && tipo === id ? "active" : ""}">${esc(label)}</a>`;

  bar.innerHTML = `
    <div class="shoe-bar-links">
      <span class="shoe-bar-label">Clases:</span>
      ${pill("todos", "Ver todo")}
      ${getCategoriesDB().map((c) => pill(c.id, c.label)).join("")}
    </div>
    <div class="search-box" id="searchBox">
      <input type="search" class="search-input" id="shoeSearchInput"
        placeholder="Buscar zapato o clase..." aria-label="Buscar zapatos o clases" autocomplete="off" />
      <div class="search-results" id="searchResults"></div>
    </div>
  `;
  initLiveSearch();
  setBarHeight();
}

function initLiveSearch() {
  const input = document.getElementById("shoeSearchInput");
  const resultsEl = document.getElementById("searchResults");
  if (!input || !resultsEl) return;

  function updateResults() {
    const q = norm(input.value.trim());
    if (!q) {
      resultsEl.classList.remove("open");
      resultsEl.innerHTML = "";
      return;
    }

    const categories = getCategoriesDB();
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c.label]));
    const matchedCategories = categories.filter((c) => norm(c.label).includes(q));
    const matchedShoes = getShoesDB().filter((s) =>
      [s.name, s.note, s.description, catMap[s.category] || s.category].some((t) => norm(t).includes(q))
    );

    if (!matchedCategories.length && !matchedShoes.length) {
      resultsEl.innerHTML = `<div class="search-empty">Sin coincidencias para "${esc(input.value.trim())}"</div>`;
      resultsEl.classList.add("open");
      return;
    }

    let html = "";
    if (matchedCategories.length) {
      html += `<div class="search-group-title">Clases</div>` + matchedCategories.map((cat) => `
        <a class="search-item" href="coleccion.html?tipo=${encodeURIComponent(cat.id)}">
          <div class="search-thumb">${renderSingleMedia(cat.imageUrl, cat.label, cat.tone, 0)}</div>
          <div>
            <div class="search-item-name">${esc(cat.label)}</div>
            <div class="search-item-sub">Ver clase completa</div>
          </div>
          <span class="search-item-price">Clase</span>
        </a>`).join("");
    }
    if (matchedShoes.length) {
      html += `<div class="search-group-title">Zapatos</div>` + matchedShoes.map((shoe) => `
        <button type="button" class="search-item" data-open-product="${esc(shoe.id)}">
          <div class="search-thumb">${renderShoeVisual(shoe)}</div>
          <div>
            <div class="search-item-name">${esc(shoe.name)}</div>
            <div class="search-item-sub">${esc(shoe.note)}</div>
          </div>
          <span class="search-item-price">${formatPrice(shoe.price)}</span>
        </button>`).join("");
    }

    resultsEl.innerHTML = html;
    resultsEl.classList.add("open");
  }

  resultsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open-product]");
    if (!btn) return;
    resultsEl.classList.remove("open");
    openProductModal(btn.dataset.openProduct);
  });
  input.addEventListener("input", updateResults);
  input.addEventListener("focus", updateResults);

  // Un solo listener global (antes se acumulaba en cada render)
  if (!searchBound) {
    searchBound = true;
    document.addEventListener("click", (e) => {
      const box = document.getElementById("searchBox");
      if (box && !box.contains(e.target)) {
        document.getElementById("searchResults")?.classList.remove("open");
      }
    });
  }
}

/* ---------- Capas (modal y carrito): foco, scroll y Escape ---------- */
function lockScroll() {
  const open = document.querySelector(".product-modal-backdrop.open, .cart-drawer.open");
  document.body.classList.toggle("no-scroll", !!open);
}

function openLayer(el, focusSelector) {
  if (!el.classList.contains("open")) lastFocus = document.activeElement;
  el.classList.add("open");
  lockScroll();
  el.querySelector(focusSelector)?.focus();
}

function closeLayer(el) {
  if (!el || !el.classList.contains("open")) return;
  el.classList.remove("open");
  lockScroll();
  lastFocus?.focus?.();
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document.getElementById("searchResults")?.classList.remove("open");
    closeProductModal();
    closeDrawer();
    setNav(false);
    return;
  }
  if (e.key !== "Tab") return;
  const layer = document.querySelector(".product-modal-backdrop.open .product-modal, .cart-drawer.open, #mainNav.open");
  if (!layer) return;
  const f = [...layer.querySelectorAll("button, a[href], select, input")].filter((x) => !x.disabled);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

/* ---------- Modal de producto ---------- */
function injectProductModal() {
  if (document.getElementById("productModalBackdrop")) return;
  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <div class="product-modal-backdrop" id="productModalBackdrop" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <div class="product-modal" id="productModal">
        <button class="close-btn modal-close" id="closeProductModal" type="button" aria-label="Cerrar detalle">✕</button>
        <div id="productModalBody"></div>
      </div>
    </div>`;
  document.body.appendChild(wrapper);

  document.getElementById("closeProductModal").addEventListener("click", closeProductModal);
  document.getElementById("productModalBackdrop").addEventListener("click", (e) => {
    if (e.target.id === "productModalBackdrop") closeProductModal();
  });
}

function closeProductModal() {
  closeLayer(document.getElementById("productModalBackdrop"));
}

function openProductModal(productId) {
  injectProductModal();
  const shoes = getShoesDB();
  const product = shoes.find((s) => s.id === productId);
  if (!product) return;

  const catLabel = getCategoriesDB().find((c) => c.id === product.category)?.label || product.category;
  const real = getShoeImages(product).filter(Boolean);
  const views = real.length ? real : ["", "", ""];
  const media = (i) => renderSingleMedia(views[i], `${product.name} vista ${i + 1}`, product.tone, i);

  const sameCat = shoes.filter((s) => s.id !== product.id && s.category === product.category);
  const others = shoes.filter((s) => s.id !== product.id && s.category !== product.category);
  const recs = [...sameCat, ...others].slice(0, 3);

  const bodyEl = document.getElementById("productModalBody");
  bodyEl.innerHTML = `
    <div class="modal-main">
      <div>
        <div class="gallery-main" id="modalMainImg">${media(0)}</div>
        ${views.length > 1 ? `<div class="gallery-thumbs">${views.map((_, i) => `
          <button type="button" class="thumb-btn ${i === 0 ? "active" : ""}" data-thumb="${i}" aria-label="Ver imagen ${i + 1}" aria-pressed="${i === 0}">${media(i)}</button>`).join("")}
        </div>` : ""}
      </div>
      <div class="modal-details">
        <span class="eyebrow">${esc(catLabel)}</span>
        <h2 id="modalTitle">${esc(product.name)}</h2>
        <div class="modal-price">${formatPrice(product.price)}</div>
        <p class="modal-desc">${esc(product.description)}</p>
        <p class="card-sub" style="margin-bottom:1.3rem;">${esc(product.note)}</p>
        <div class="size-label">Talla y disponibilidad</div>
        <div class="size-picker" role="group" aria-label="Talla">
          ${SIZES.map((s) => { const n = getStock(product, s); return `
            <button type="button" class="size-chip" data-size="${s}" ${n ? "" : "disabled"} aria-pressed="false">
              <strong>${s.replace(" cm", "")}</strong>
              <span>${n === 0 ? "Agotado" : n <= 3 ? `Quedan ${n}` : `${n} disp.`}</span>
            </button>`; }).join("")}
        </div>
        <p class="stock-note" id="stockNote" aria-live="polite"></p>
        <div class="modal-actions">
          <button type="button" class="btn-primary" id="modalAddBtn">Añadir a la bolsa</button>
        </div>
      </div>
    </div>
    ${recs.length ? `<div class="rec-section">
      <h3>También te puede interesar</h3>
      <div class="rec-grid">${recs.map((r) => `
        <button type="button" class="rec-card" data-rec-id="${esc(r.id)}">
          <div class="rec-media">${renderShoeVisual(r)}</div>
          <div class="card-meta">
            <span class="card-title" style="font-size:1.15rem;">${esc(r.name)}</span>
            <span class="card-price">${formatPrice(r.price)}</span>
          </div>
        </button>`).join("")}
      </div>
    </div>` : ""}`;

  bodyEl.querySelectorAll("[data-thumb]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.thumb);
      bodyEl.querySelectorAll("[data-thumb]").forEach((b, i) => {
        b.classList.toggle("active", i === idx);
        b.setAttribute("aria-pressed", String(i === idx));
      });
      document.getElementById("modalMainImg").innerHTML = media(idx);
    });
  });

  let chosen = getStock(product, "26 cm") ? "26 cm" : SIZES.find((s) => getStock(product, s)) || null;
  const addBtn = document.getElementById("modalAddBtn");
  const noteEl = document.getElementById("stockNote");
  function paintSize() {
    bodyEl.querySelectorAll("[data-size]").forEach((b) => {
      const on = b.dataset.size === chosen;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const n = chosen ? getStock(product, chosen) : 0;
    addBtn.disabled = !n;
    addBtn.textContent = n ? "Añadir a la bolsa" : "Agotado";
    noteEl.textContent = n
      ? `Talla ${chosen}: ${n} par${n === 1 ? "" : "es"} en stock`
      : "Este modelo está agotado por ahora.";
  }
  bodyEl.querySelectorAll("[data-size]").forEach((b) =>
    b.addEventListener("click", () => { chosen = b.dataset.size; paintSize(); })
  );
  addBtn.addEventListener("click", () => chosen && addToCart(product.id, chosen));
  paintSize();

  bodyEl.querySelectorAll("[data-rec-id]").forEach((card) => {
    card.addEventListener("click", () => openProductModal(card.dataset.recId));
  });

  document.getElementById("productModal").scrollTop = 0;
  openLayer(document.getElementById("productModalBackdrop"), "#closeProductModal");
}

/* ---------- Carrito lateral ---------- */
function injectCartDrawer() {
  if (document.getElementById("cartDrawer")) return;
  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <div class="drawer-backdrop" id="drawerBackdrop"></div>
    <aside class="cart-drawer" id="cartDrawer" role="dialog" aria-modal="true" aria-label="Bolsa de compras">
      <div class="drawer-head">
        <h2>Tu bolsa</h2>
        <button class="close-btn" id="closeDrawerBtn" type="button" aria-label="Cerrar bolsa">✕</button>
      </div>
      <div class="drawer-items" id="drawerItems"></div>
      <div class="drawer-foot">
        <div class="subtotal-row"><span>Subtotal</span><strong id="drawerSubtotal">$0</strong></div>
        <button class="btn-primary" id="checkoutBtn" type="button" style="width:100%;">Finalizar pedido</button>
      </div>
    </aside>`;
  document.body.appendChild(wrapper);

  document.getElementById("bagBtn")?.addEventListener("click", openDrawer);
  document.getElementById("closeDrawerBtn").addEventListener("click", closeDrawer);
  document.getElementById("drawerBackdrop").addEventListener("click", closeDrawer);
  document.getElementById("checkoutBtn").addEventListener("click", checkout);
  document.getElementById("drawerItems").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-qty], [data-remove]");
    if (!btn) return;
    if (btn.dataset.qty !== undefined) changeQty(Number(btn.dataset.qty), Number(btn.dataset.delta));
    else removeItem(Number(btn.dataset.remove));
  });
}

// Pedido de demostración: descuenta el stock en este navegador (aún no hay servidor)
function checkout() {
  if (!cart.length) return showToast("Tu bolsa está vacía");
  if (syncCart()) {
    renderCart();
    return showToast("Ajustamos tu bolsa al stock disponible. Revísala y confirma de nuevo");
  }
  const shoes = getShoesDB();
  cart.forEach((i) => {
    const s = shoes.find((x) => x.id === i.id);
    if (s) s.stock[i.size] = Math.max(0, getStock(s, i.size) - i.qty);
  });
  if (!saveShoesDB(shoes)) return showToast("No se pudo guardar el pedido");
  cart = [];
  saveCart();
  updateBagCounter();
  renderCart();
  window.dispatchEvent(new Event("catalog-changed"));
  showToast("Pedido de demostración registrado: el stock se actualizó en este navegador");
}

function openDrawer() {
  syncCart();
  renderCart();
  document.getElementById("drawerBackdrop")?.classList.add("open");
  openLayer(document.getElementById("cartDrawer"), "#closeDrawerBtn");
}

function closeDrawer() {
  document.getElementById("drawerBackdrop")?.classList.remove("open");
  closeLayer(document.getElementById("cartDrawer"));
}

function updateBagCounter() {
  const total = cart.reduce((acc, i) => acc + i.qty, 0);
  const el = document.getElementById("bagCount");
  if (el) el.textContent = total;
  document.getElementById("bagBtn")?.setAttribute("aria-label", `Bolsa, ${total} artículo${total === 1 ? "" : "s"}`);
}

function addToCart(productId, size = "26 cm") {
  const product = getShoesDB().find((p) => p.id === productId);
  if (!product) return;

  const existing = cart.find((i) => i.id === productId && i.size === size);
  const stock = getStock(product, size);
  if (stock <= 0) return showToast(`Talla ${size} agotada. Elige otra en el detalle del zapato`);
  if ((existing ? existing.qty : 0) >= stock) return showToast(`Solo hay ${stock} par${stock === 1 ? "" : "es"} en talla ${size}`);
  if (existing) existing.qty += 1;
  else cart.push({
    id: product.id, name: product.name, price: product.price,
    tone: product.tone || "#8C6239", images: getShoeImages(product), size, qty: 1
  });

  saveCart();
  updateBagCounter();
  renderCart();
  showToast(`${product.name} (${size}) añadido`);
}

function changeQty(index, delta) {
  if (!cart[index]) return;
  const max = getStock(getShoesDB().find((s) => s.id === cart[index].id), cart[index].size);
  if (delta > 0 && cart[index].qty >= max) return showToast(`Solo hay ${max} par${max === 1 ? "" : "es"} en talla ${cart[index].size}`);
  cart[index].qty += delta;
  if (cart[index].qty <= 0) cart.splice(index, 1);
  saveCart();
  updateBagCounter();
  renderCart();
}

function removeItem(index) {
  cart.splice(index, 1);
  saveCart();
  updateBagCounter();
  renderCart();
}

function renderCart() {
  const listEl = document.getElementById("drawerItems");
  const subtotalEl = document.getElementById("drawerSubtotal");
  if (!listEl || !subtotalEl) return;

  if (!cart.length) {
    listEl.innerHTML = `<div class="cart-empty">Aún no has agregado calzado a tu bolsa.</div>`;
    subtotalEl.textContent = formatPrice(0);
    return;
  }

  listEl.innerHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <div class="cart-thumb">${renderShoeVisual(item)}</div>
      <div>
        <div class="cart-item-title">${esc(item.name)}</div>
        <div class="cart-item-meta">Talla ${esc(item.size)} · ${formatPrice(item.price)}</div>
        <div class="qty-controls">
          <button type="button" aria-label="Restar cantidad" data-qty="${idx}" data-delta="-1">−</button>
          <span>${item.qty}</span>
          <button type="button" aria-label="Sumar cantidad" data-qty="${idx}" data-delta="1">+</button>
        </div>
      </div>
      <button class="remove-btn" type="button" data-remove="${idx}">Quitar</button>
    </div>`).join("");

  subtotalEl.textContent = formatPrice(cart.reduce((sum, i) => sum + i.price * i.qty, 0));
}

// Si cambias el carrito en otra pestaña, esta se actualiza (y no lo pisa)
window.addEventListener("storage", (e) => {
  if (e.key === DB_KEYS.shoes) window.dispatchEvent(new Event("catalog-changed"));
  if (e.key === DB_KEYS.cart) {
    cart = loadCart();
    updateBagCounter();
    renderCart();
  }
});

/* ---------- Tarjetas, inicio y colección ---------- */
function cardTemplate(item) {
  const id = esc(item.id), name = esc(item.name), out = totalStock(item) === 0;
  return `
    <article class="card">
      <div class="card-media">
        <button type="button" class="media-btn" data-open-product="${id}" aria-label="Ver detalles de ${name}">${renderShoeVisual(item)}</button>
        ${out ? `<span class="badge-out">Agotado</span>` : `<button class="quick-add" type="button" data-add="${id}" aria-label="Añadir ${name} a la bolsa">Añadir</button>`}
      </div>
      <div class="card-meta">
        <h3 class="card-title"><button type="button" class="title-btn" data-open-product="${id}">${name}</button></h3>
        <span class="card-price">${formatPrice(item.price)}</span>
      </div>
      <p class="card-sub">${esc(item.note)}</p>
    </article>`;
}

function bindCardEvents(container) {
  container.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    const open = e.target.closest("[data-open-product]");
    const sel = document.getElementById("sizeSelect");
    if (add) { if (sel) addToCart(add.dataset.add, sel.value); else openProductModal(add.dataset.add); }
    else if (open) openProductModal(open.dataset.openProduct);
  });
}

function renderFeaturedHome() {
  const grid = document.getElementById("featuredGrid");
  if (!grid) return;
  function draw() {
    const shoes = getShoesDB();
    const featured = shoes.filter((i) => i.featured);
    const list = featured.length ? featured : shoes.slice(0, 3);
    grid.innerHTML = list.length
      ? list.map(cardTemplate).join("")
      : `<p class="empty-state">Aún no hay zapatos en el catálogo.</p>`;
  }
  draw();
  bindCardEvents(grid);
  window.addEventListener("catalog-changed", draw);
}

function renderCollectionPage() {
  const grid = document.getElementById("collectionGrid");
  const filtersEl = document.getElementById("collectionFilters");
  if (!grid || !filtersEl) return;

  const categories = getCategoriesDB();
  let active = new URLSearchParams(window.location.search).get("tipo") || "todos";
  if (active !== "todos" && !categories.some((c) => c.id === active)) active = "todos";

  filtersEl.innerHTML = [
    `<button class="filter-btn" data-filter="todos" type="button">Todos</button>`,
    ...categories.map((c) => `<button class="filter-btn" data-filter="${esc(c.id)}" type="button">${esc(c.label)}</button>`)
  ].join("");

  function draw() {
    filtersEl.querySelectorAll(".filter-btn").forEach((b) => {
      const on = b.dataset.filter === active;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    document.querySelectorAll(".shoe-pill").forEach((p) => p.classList.toggle("active", p.dataset.tipo === active));
    const shoes = getShoesDB();
    const items = active === "todos" ? shoes : shoes.filter((i) => i.category === active);
    grid.innerHTML = items.length
      ? items.map(cardTemplate).join("")
      : `<p class="empty-state">Todavía no hay zapatos en esta clase.</p>`;
  }

  filtersEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    active = btn.dataset.filter;
    try {
      history.replaceState(null, "", active === "todos" ? window.location.pathname : `?tipo=${encodeURIComponent(active)}`);
    } catch { /* algunos navegadores bloquean esto en file:// */ }
    draw();
  });

  bindCardEvents(grid);
  draw();
  window.addEventListener("catalog-changed", draw);
}

function initContactForm() {
  const form = document.getElementById("contactForm");
  if (!form) return;
  document.querySelectorAll("[data-contact-email]").forEach((el) => (el.textContent = CONTACT_EMAIL));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!CONTACT_EMAIL || CONTACT_EMAIL.includes("ejemplo.com")) {
      return showToast("Falta poner tu correo real en CONTACT_EMAIL (data.js)");
    }
    const data = {
      name: document.getElementById("name").value.trim(),
      email: document.getElementById("email").value.trim(),
      message: document.getElementById("message").value.trim()
    };
    const btn = form.querySelector("button[type=submit]");
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Enviando…";
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(CONTACT_EMAIL)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...data, _subject: `Mensaje de ${data.name} desde la web`, _template: "table", _captcha: "false" })
      });
      const json = await res.json();
      if (!res.ok || String(json.success) !== "true") throw new Error(json.message || "Error al enviar");
      form.reset();
      showToast("Mensaje enviado. Te responderemos pronto.");
    } catch {
      showToast("No se pudo enviar. Abriendo tu correo para mandarlo desde ahí…");
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Mensaje de ${data.name}`)}&body=${encodeURIComponent(`${data.message}\n\n${data.name} · ${data.email}`)}`;
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initHeader();
  renderShoeBar();
  injectCartDrawer();
  injectProductModal();
  syncCart();
  renderFeaturedHome();
  renderCollectionPage();
  initContactForm();
});
