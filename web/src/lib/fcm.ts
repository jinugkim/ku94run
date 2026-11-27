import { isSupported, getMessaging, getToken, onMessage } from 'firebase/messaging';
import { app, db } from './firebase';
import { doc, updateDoc } from 'firebase/firestore';

export async function requestNotificationPermission(userId?: string): Promise<{
  success: boolean;
  token?: string;
  error?: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { success: false, error: '이 브라우저는 웹 알림을 지원하지 않습니다.' };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { success: false, error: '알림 권한이 허용되지 않았습니다.' };
    }

    const supported = await isSupported();
    if (!supported) {
      // Notification API is supported but ServiceWorker/PushManager might be limited (e.g. non-PWA iOS)
      new Notification('🐯 KU94 RUN 알림', {
        body: '알림 권한이 허용되었습니다! (로컬 알림 모드)',
        icon: '/icons/icon.svg',
      });
      return { success: true };
    }

    // Register Service Worker
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    await navigator.serviceWorker.ready;

    const messaging = getMessaging(app);
    const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

    let token = '';
    try {
      token = await getToken(messaging, {
        serviceWorkerRegistration: registration,
        vapidKey: vapidKey || undefined,
      });
    } catch (tokenErr) {
      console.warn('FCM getToken without custom VAPID key:', tokenErr);
    }

    // Save token to Firestore if user is logged in
    if (userId) {
      try {
        await updateDoc(doc(db, 'users', userId), {
          pushEnabled: true,
          fcmToken: token || null,
          fcmUpdatedAt: Date.now(),
        });
      } catch (err) {
        console.warn('Failed to save FCM token to Firestore:', err);
      }
    }

    // Show a welcome notification
    if (registration && registration.showNotification) {
      registration.showNotification('🐯 KU94 RUN 알림 활성화 완료', {
        body: '저녁 달리기 리마인더와 동기들의 응원 알림을 실시간으로 전해드립니다!',
        icon: '/icons/icon.svg',
        badge: '/icons/icon.svg',
      });
    }

    return { success: true, token };
  } catch (err: any) {
    console.error('Push notification permission error:', err);
    return { success: false, error: err?.message || '알림 설정 중 오류가 발생했습니다.' };
  }
}

export function subscribeForegroundMessages(onReceive: (payload: any) => void) {
  if (typeof window === 'undefined') return () => {};

  isSupported().then((supported) => {
    if (!supported) return;
    try {
      const messaging = getMessaging(app);
      return onMessage(messaging, (payload) => {
        onReceive(payload);
      });
    } catch (e) {
      console.warn('Foreground messaging subscribe warning:', e);
    }
  });

  return () => {};
}
