const grid = document.querySelector("#grid");

(async () => {
  showStatus(grid, "Loading…");
  try {
    const photos = await api("/photos");
    if (!photos.length) return showStatus(grid, "No photos yet.");

    grid.replaceChildren(...photos.map((p) => {
      const img = el("img", { src: p.imageUrl, alt: p.title, loading: "lazy" });
      const caption = el("figcaption", {},
        el("strong", { text: p.title }),
        el("span", { text: p.caption || "" })
      );
      return el("figure", { class: "photo" }, img, caption);
    }));
  } catch (err) {
    showStatus(grid, "Couldn't load photos. " + err.message, true);
  }
})();