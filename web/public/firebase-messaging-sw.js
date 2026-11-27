// Firebase Cloud Messaging Service Worker
importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyAf9ev8iyU1h_BPe1kanLyhn6I-ZuY3-Ek",
  authDomain: "ku94run-challenge.firebaseapp.com",
  projectId: "ku94run-challenge",
  messagingSenderId: "862353889826",
  appId: "1:862353889826:web:5624613ce8d47c6fee487b",
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] 백그라운드 메시지 수신:', payload);
  const title = payload.notification?.title || payload.data?.title || '🐯 KU94 RUN 챌린지';
  const options = {
    body: payload.notification?.body || payload.data?.body || '동기들의 새로운 러닝 소식이 도착했습니다!',
    icon: '/icons/icon.svg',
    badge: '/icons/icon.svg',
    data: {
      url: payload.data?.url || '/',
    },
  };

  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
