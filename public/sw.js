self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body, tag, path } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/brand/logo.png",
      data: { path },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data.path, self.location.origin);
  if (destination.origin !== self.location.origin) return;
  event.waitUntil(self.clients.openWindow(destination.href));
});
