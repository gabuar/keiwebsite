if (new URLSearchParams(window.location.search).get("welcome") === "kei") {
  window.history.replaceState(null, "", window.location.pathname);

  const overlay = document.createElement("div");
  overlay.className = "login-welcome";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");

  const card = document.createElement("div");
  card.className = "login-welcome-card";

  const tulips = document.createElement("div");
  tulips.className = "login-welcome-tulips";
  tulips.setAttribute("aria-hidden", "true");

  for (let index = 0; index < 3; index += 1) {
    const tulip = document.createElement("span");
    tulip.className = "login-welcome-tulip";
    tulip.append(
      Object.assign(document.createElement("span"), { className: "login-welcome-bloom" }),
      Object.assign(document.createElement("span"), { className: "login-welcome-stem" }),
      Object.assign(document.createElement("span"), { className: "login-welcome-leaf" })
    );
    tulips.append(tulip);
  }

  const title = document.createElement("h1");
  title.className = "login-welcome-title";
  title.textContent = "Welcome, Kei";

  card.append(tulips, title);
  overlay.append(card);
  document.body.append(overlay);

  window.requestAnimationFrame(() => overlay.classList.add("is-visible"));
  window.setTimeout(() => {
    overlay.classList.add("is-leaving");
    window.setTimeout(() => overlay.remove(), 400);
  }, 2200);
}
