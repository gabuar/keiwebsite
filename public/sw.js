self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  event.waitUntil(self.registration.showNotification(payload.title || "KeiGlow", {
    body: payload.body || "There's a new update for you.",
    icon: "/icons/keiglow-192.png",
    badge: "/icons/keiglow-192.png",
    tag: payload.tag || "keiglow-update",
    data: { url: payload.url || "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data.url || "/", self.location.origin);
  if (destination.origin !== self.location.origin) return;

  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        return client.navigate(destination.href).then(() => client.focus());
      }
    }
    return clients.openWindow(destination.href);
  }));
});
