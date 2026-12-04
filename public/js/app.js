// Fetch wrapper: sends/receives JSON, bounces to login if not signed in

// Fetch wrapper: supports JSON and FormData
async function api(path, options = {}) {
  const isFormData = options.body instanceof FormData;

  const headers = { ...options.headers };

  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch("/api" + path, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    location.href = "/login.html";
    throw new Error("Not signed in");
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || data.message || "Something went wrong");
  }

  return data;
}


// Tiny helper to build elements safely (text never becomes HTML)
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

function showStatus(container, text, isError = false) {
  container.replaceChildren(el("p", { class: "status" + (isError ? " error" : ""), text }));
}

// Build the nav bar
(function buildNav() {
  const mount = document.querySelector("#nav");
  if (!mount) return;

  const links = [
    ["/", "Home"],
    ["/gallery", "Gallery"],
    ["/letters", "Letters"],
    ["/favorites", "Favorites"],
    ["/music", "Music"],
  ];

  const nav = el("nav", { class: "nav", "aria-label": "Main navigation" });
  const brand = el("a", { class: "brand", href: "/" },
    el("span", { class: "brand-mark", text: "K" }),
    el("span", { text: "KeiGlow" })
  );

  const list = el("div", { class: "nav-links" });
  for (const [href, label] of links) {
    const a = el("a", { href, text: label });
    if (location.pathname === href) a.classList.add("active");
    list.append(a);
  }

  const logout = el("button", { type: "button", text: "Log out" });
  logout.addEventListener("click", async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    location.href = "/login.html";
  });
  list.append(logout);

  nav.append(brand, list);
  mount.replaceWith(nav);

  // Add the Admin link only if the signed-in user is an admin
  fetch("/api/auth/me")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && data.user && data.user.role === "admin") {
        const a = el("a", { href: "/admin", text: "Admin" });
        if (location.pathname === "/admin") a.classList.add("active");
        list.insertBefore(a, logout);
      }
    })
    .catch(() => {});
})();