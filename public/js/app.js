// Fetch wrapper: sends/receives JSON, bounces to login if not signed in

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch((error) => {
    console.error("Service worker registration failed:", error);
  });
}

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

async function setupNotifications() {
  const region = el("section", {
    class: "notifications",
    "aria-label": "Site updates",
    "aria-live": "polite",
  });
  region.hidden = true;
  document.body.insertBefore(region, document.querySelector("main"));

  const sectionNames = {
    home: "Home",
    gallery: "Gallery",
    letters: "Letters",
    favorites: "Favorites",
    music: "Music",
    "xtra-special": "Xtra Special",
  };
  const actionLabels = {
    added: "New in",
    updated: "Updated in",
    removed: "Removed from",
  };
  let visibleNotifications = [];
  const pushControls = createPushControls();

  function renderNotifications(notifications) {
    visibleNotifications = notifications;
    region.replaceChildren();
    region.hidden = notifications.length === 0 && !pushControls;

    for (const notification of notifications) {
      const card = el("article", { class: "notification" });
      const dismiss = el("button", {
        class: "notification-dismiss",
        type: "button",
        "aria-label": "Dismiss notification",
        text: "×",
      });
      const content = el("div", { class: "notification-content" },
        el("p", {
          class: "notification-kicker",
          text: `${actionLabels[notification.action] || "Update in"} ${sectionNames[notification.section] || "KeiGlow"}`,
        }),
        el("strong", { text: notification.title })
      );
      const error = el("small", { class: "notification-error", role: "status" });
      content.append(error);

      dismiss.addEventListener("click", async () => {
        dismiss.disabled = true;
        error.textContent = "";
        try {
          await api(`/notifications/${notification._id}/dismiss`, { method: "POST" });
          renderNotifications(visibleNotifications.filter((item) => item._id !== notification._id));
        } catch (requestError) {
          error.textContent = "Couldn't dismiss this update. " + requestError.message;
          dismiss.disabled = false;
        }
      });

      card.append(content, dismiss);
      region.append(card);
    }
    if (pushControls) region.append(pushControls.element);
  }

  try {
    renderNotifications(await api("/notifications"));
  } catch (error) {
    region.hidden = false;
    region.append(el("p", {
      class: "notification-load-error",
      role: "status",
      text: "Updates couldn't be loaded. " + error.message,
    }));
    if (pushControls) region.append(pushControls.element);
  }
}

function createPushControls() {
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = navigator.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches;
  if (isIos && !isStandalone) {
    return {
      element: el("div", { class: "push-controls" },
        el("p", {
          class: "push-status",
          text: "On iPhone or iPad, use Share > Add to Home Screen, then open KeiGlow from its icon to enable notifications.",
        })
      ),
    };
  }

  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return null;
  }

  const controls = el("div", { class: "push-controls" });
  const button = el("button", { class: "push-toggle", type: "button", text: "Enable phone notifications" });
  const status = el("p", { class: "push-status", role: "status" });
  controls.append(button, status);
  let registration;
  let subscription = null;

  async function refresh() {
    registration = await navigator.serviceWorker.register("/sw.js");
    subscription = await registration.pushManager.getSubscription();
    button.textContent = subscription ? "Turn off phone notifications" : "Enable phone notifications";
    if (Notification.permission === "denied" && !subscription) {
      button.disabled = true;
      status.textContent = "Notifications are blocked in your browser settings.";
    }
  }

  refresh().catch((error) => {
    status.textContent = "Push notifications aren't available. " + error.message;
    button.disabled = true;
  });

  button.addEventListener("click", async () => {
    button.disabled = true;
    status.textContent = "";

    try {
      const permissionRequest = !subscription && Notification.permission === "default"
        ? Notification.requestPermission()
        : Promise.resolve(Notification.permission);
      const permission = await permissionRequest;
      if (!subscription && permission !== "granted") {
        status.textContent = "Allow notifications in your browser to receive updates.";
        return;
      }

      registration = registration || await navigator.serviceWorker.ready;
      if (subscription) {
        const endpoint = subscription.endpoint;
        const unsubscribed = await subscription.unsubscribe();
        if (!unsubscribed) throw new Error("The browser couldn't unsubscribe.");
        await api("/push/subscriptions", {
          method: "DELETE",
          body: JSON.stringify({ endpoint }),
        });
        subscription = null;
        status.textContent = "Phone notifications are off.";
      } else {
        const { publicKey } = await api("/push/public-key");
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(publicKey),
        });
        await api("/push/subscriptions", {
          method: "POST",
          body: JSON.stringify(subscription),
        });
        status.textContent = "Phone notifications are on.";
      }

      button.textContent = subscription ? "Turn off phone notifications" : "Enable phone notifications";
    } catch (error) {
      status.textContent = "Couldn't update phone notifications. " + error.message;
    } finally {
      button.disabled = Notification.permission === "denied" && !subscription;
    }
  });

  return { element: controls };
}

function decodeVapidKey(value) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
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
    ["/xtra-special", "Xtra Special"],
  ];

  const nav = el("nav", { class: "nav", "aria-label": "Main navigation" });
  const brand = el("a", { class: "brand", href: "/" },
    el("img", { class: "brand-mark", src: "/icons/keiglow-192.png", alt: "" }),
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
      } else if (data && data.user) {
        setupNotifications();
      }
    })
    .catch(() => {});
})();