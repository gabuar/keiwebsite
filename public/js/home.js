async function loadHomeUpdates() {
  const mount = document.querySelector("#home-updates");
  if (!mount) return;

  try {
    const updates = await api("/home-updates");
    if (!updates.length) {
      mount.remove();
      return;
    }

    mount.append(
      el("p", { class: "eyebrow", text: "A note for you" }),
      el("div", { class: "home-update-list" },
        ...updates.map((update) => el("article", { class: "home-update" },
          el("h2", { text: update.title }),
          el("p", { text: update.body }),
          el("time", {
            dateTime: update.updatedAt,
            text: new Date(update.updatedAt).toLocaleDateString(),
          })
        ))
      )
    );
  } catch (error) {
    showStatus(mount, "Couldn't load home updates. " + error.message, true);
  }
}

loadHomeUpdates();
