// ตัวรับแจ้งเตือนเด้ง (Web Push) ถูกเรียกใช้จาก sw.js ด้วย importScripts('/push-handler.js')
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch (e) { d = { body: event.data ? event.data.text() : '' } }
  event.waitUntil(
    self.registration.showNotification(d.title || 'สายใยสามารถดี', {
      body: d.body || '',
      tag: d.tag || 'chat',
      renotify: true,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: d.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ('focus' in c) return c.focus() }
      return self.clients.openWindow(url)
    }),
  )
})
