const list = document.querySelector("#list");

(async () => {
  showStatus(list, "Loading…");
  try {
    const letters = await api("/letters");
    if (!letters.length) return showStatus(list, "No letters yet. Check back soon.");

    list.replaceChildren(...letters.map((l) => {
      const date = new Date(l.publishAt).toLocaleDateString("en-PH", {
        year: "numeric", month: "long", day: "numeric",
      });
      const summary = el("summary", {},
        el("h3", { text: l.title }),
        el("time", { datetime: l.publishAt, text: date })
      );
      const body = el("div", { class: "letter-body", text: l.body });
      return el("details", { class: "letter" }, summary, body);
    }));
  } catch (err) {
    showStatus(list, "Couldn't load letters. " + err.message, true);
  }
})();