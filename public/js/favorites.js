const grid = document.querySelector("#grid");
const filters = document.querySelector("#filters");
const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

let items = [];
let active = "All";

function card(f) {
  const date = new Date(f.priceUpdatedAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });

  const link = el("a", {
    class: "fav-card",
    href: f.shopeeUrl,
    target: "_blank",
    rel: "noopener noreferrer",
  });

  if (f.imageUrl) link.append(el("img", { src: f.imageUrl, alt: f.name, loading: "lazy" }));

  const info = el("div", { class: "fav-info" });
  if (f.category) info.append(el("span", { class: "fav-cat", text: f.category }));
  info.append(
    el("h3", { text: f.name }),
    el("span", { class: "fav-price", text: peso.format(f.price) }),
    el("small", { text: "Price as of " + date }),
    el("span", { class: "fav-cta", text: "View on Shopee →" })
  );

  link.append(info);
  return link;
}

function render() {
  const shown = active === "All" ? items : items.filter((f) => f.category === active);
  if (!shown.length) return showStatus(grid, "Nothing here yet.");
  grid.replaceChildren(...shown.map(card));
}

function renderFilters() {
  const cats = ["All", ...new Set(items.map((f) => f.category).filter(Boolean))];
  filters.replaceChildren(...cats.map((c) => {
    const chip = el("button", { type: "button", class: "chip" + (c === active ? " active" : ""), text: c });
    chip.addEventListener("click", () => {
      active = c;
      renderFilters();
      render();
    });
    return chip;
  }));
}

(async () => {
  showStatus(grid, "Loading…");
  try {
    items = await api("/favorites");
    renderFilters();
    render();
  } catch (err) {
    showStatus(grid, "Couldn't load favorites. " + err.message, true);
  }
})();