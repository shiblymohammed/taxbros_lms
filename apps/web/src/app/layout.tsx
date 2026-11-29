import type { Metadata, Viewport } from 'next';
import { Geist_Mono, Inter, Manrope } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { PwaRegister } from '@/components/shared/pwa-register';
import { AppSplash } from '@/components/shared/app-splash';
import { ActivityWaveBar } from '@/components/ui/wave-loader';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: { default: 'TAXBROS LMS', template: '%s · TAXBROS LMS' },
  description: 'TAXBROS institute learning, attendance and practice-lab platform',
  applicationName: 'TAXBROS LMS',
  appleWebApp: { capable: true, title: 'TAXBROS', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
};

// Allow pinch-zoom (accessibility); fit the device width (R34)
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f4c5c',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AppSplash />
        <ActivityWaveBar />
        {children}
        <Toaster />
        <PwaRegister />
      </body>
    </html>
  );
}
