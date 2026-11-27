import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ChallengeProvider } from '@/context/ChallengeContext';
import InAppBrowserGuard from '@/components/InAppBrowserGuard';
import ProfileModal from '@/components/ProfileModal';

export const metadata: Metadata = {
  title: 'KU94 RUN · 고려대 94 러닝 크루',
  description: '고려대학교 94학번 러닝 모임 100일 챌린지 · 월간 가민 챌린지 통합 웹앱',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#7a1735',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" className="h-full bg-[#fbf8f5] text-[#2b1b20] dark:bg-[#121013] dark:text-[#f5e9ec]">
      <body className="min-h-full font-sans antialiased">
        <AuthProvider>
          <ChallengeProvider>
            <InAppBrowserGuard />
            <ProfileModal />
            {children}
          </ChallengeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
