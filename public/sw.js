self.addEventListener('push', (event) => {
  const payload = event.data ? event.data.json() : { title: 'Big Shift Energy', body: 'Building update' }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Big Shift Energy', {
      body: payload.body || '',
      icon: '/brand/app-icon.png',
    }),
  )
})
