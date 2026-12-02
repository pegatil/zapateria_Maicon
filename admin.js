function slugify(text) {
  return norm(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function uid() {
  return (crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
}

function populateCategorySelect() {
  const select = document.getElementById("shoeCategory");
  if (!select) return;
  select.innerHTML = getCategoriesDB()
    .map((cat) => `<option value="${esc(cat.id)}">${esc(cat.label)}</option>`)
    .join("");
}

function renderStockFields() {
  const box = document.getElementById("stockFields");
  if (!box) return;
  box.innerHTML = SIZES.map((s) => `
    <label class="stock-mini"><span>${s.replace(" cm", "")}</span>
      <input type="number" min="0" step="1" inputmode="numeric" value="0" data-new-stock="${s}" aria-label="Stock talla ${s}"></label>`).join("");
}

function renderShoesTable() {
  const tbody = document.getElementById("shoesTableBody");
  if (!tbody) return;

  const catMap = Object.fromEntries(getCategoriesDB().map((c) => [c.id, c.label]));
  const shoes = getShoesDB();

  tbody.innerHTML = shoes.length
    ? shoes.map((shoe) => {
        const withUrl = getShoeImages(shoe).filter(Boolean).length;
        return `
        <tr>
          <td><strong>${esc(shoe.name)}</strong></td>
          <td>${esc(catMap[shoe.category] || shoe.category)}</td>
          <td>${formatPrice(shoe.price)}</td>
          <td><div class="stock-grid">${SIZES.map((s) => `
            <label class="stock-mini"><span>${s.replace(" cm", "")}</span>
              <input type="number" min="0" step="1" inputmode="numeric" value="${getStock(shoe, s)}" data-stock-id="${esc(shoe.id)}" data-size="${s}" aria-label="Stock talla ${s} de ${esc(shoe.name)}"></label>`).join("")}</div></td>
          <td>${shoe.featured ? "Sí" : "No"}</td>
          <td>${withUrl ? `${withUrl} de 3 con URL` : "Dibujo base"}</td>
          <td><button class="danger-link" type="button" data-delete="${esc(shoe.id)}">Eliminar</button></td>
        </tr>`;
      }).join("")
    : `<tr><td colspan="7" class="empty-state">No hay modelos registrados.</td></tr>`;
}

function deleteShoe(shoeId) {
  const shoe = getShoesDB().find((s) => s.id === shoeId);
  if (!shoe || !confirm(`¿Eliminar "${shoe.name}" del catálogo?`)) return;

  saveShoesDB(getShoesDB().filter((s) => s.id !== shoeId));
  syncCart(); // quita el zapato de la bolsa si estaba ahí
  renderShoesTable();
  renderShoeBar();
  showToast("Zapato eliminado del catálogo");
}

function initAdminForms() {
  const categoryForm = document.getElementById("categoryForm");
  const shoeForm = document.getElementById("shoeForm");

  document.getElementById("shoesTableBody")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-delete]");
    if (btn) deleteShoe(btn.dataset.delete);
  });

  document.getElementById("shoesTableBody")?.addEventListener("change", (e) => {
    const input = e.target.closest("[data-stock-id]");
    if (!input) return;
    const shoes = getShoesDB();
    const shoe = shoes.find((s) => s.id === input.dataset.stockId);
    if (!shoe) return;
    const n = Math.max(0, Math.floor(Number(input.value)) || 0);
    shoe.stock[input.dataset.size] = n;
    input.value = n;
    if (!saveShoesDB(shoes)) return showToast("No se pudo guardar (almacenamiento lleno o bloqueado)");
    syncCart();
    showToast(`Stock actualizado: ${shoe.name}, talla ${input.dataset.size} → ${n}`);
  });

  categoryForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const label = document.getElementById("categoryLabel").value.trim();
    const imageUrl = document.getElementById("categoryImageUrl")?.value.trim() || "";
    if (!label) return showToast("Escribe el nombre de la clase");

    const id = slugify(label) || `clase-${uid()}`;
    const categories = getCategoriesDB();
    if (categories.some((c) => c.id === id)) return showToast("Esa clase ya existe");

    categories.push({ id, label, imageUrl, tone: "#8C6239" });
    if (!saveCategoriesDB(categories)) return showToast("No se pudo guardar (almacenamiento lleno o bloqueado)");

    categoryForm.reset();
    populateCategorySelect();
    renderShoeBar();
    showToast(`Clase "${label}" agregada`);
  });

  shoeForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = (id) => document.getElementById(id).value.trim();

    const name = val("shoeName");
    const price = Number(val("shoePrice"));
    if (!name) return showToast("Escribe el nombre del modelo");
    if (!Number.isFinite(price) || price <= 0) return showToast("Escribe un costo válido mayor a 0");

    const note = val("shoeNote");
    const description = val("shoeDescription");
    const shoes = getShoesDB();

    shoes.unshift({
      id: `${slugify(name) || "zapato"}-${uid()}`,
      name,
      category: document.getElementById("shoeCategory").value,
      price,
      images: [val("shoeImg1"), val("shoeImg2"), val("shoeImg3")],
      note: note || "Piel seleccionada · Acabado artesanal",
      description:
        description ||
        `${note || "Piel seleccionada"}. Diseñado para ofrecer equilibrio, durabilidad y comodidad en cada paso.`,
      tone: document.getElementById("shoeTone").value,
      featured: document.getElementById("shoeFeatured").checked,
      stock: normStock(Object.fromEntries([...document.querySelectorAll("[data-new-stock]")].map((i) => [i.dataset.newStock, i.value])))
    });

    if (!saveShoesDB(shoes)) return showToast("No se pudo guardar (almacenamiento lleno o bloqueado)");

    shoeForm.reset();
    renderShoesTable();
    showToast(`"${name}" agregado al catálogo`);
  });

  document.getElementById("resetDbBtn")?.addEventListener("click", () => {
    if (!confirm("Esto borra todos los zapatos y clases que agregaste y restaura los originales. ¿Continuar?")) return;
    resetDatabase();
    syncCart();
    populateCategorySelect();
    renderShoesTable();
    renderShoeBar();
    showToast("Base de datos restaurada a valores iniciales");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderStockFields();
  populateCategorySelect();
  renderShoesTable();
  initAdminForms();
});
