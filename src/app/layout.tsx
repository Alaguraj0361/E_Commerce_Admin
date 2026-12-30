import type { Metadata } from 'next';
import './globals.css';
import { AdminLayoutWrapper } from '../components/layout/AdminLayoutWrapper';

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_ADMIN_URL || 'https://admin.nalmarafashion.com'
  ),
  title: 'NALMARA FASHION Admin | Royal Atelier Command Center',
  description: 'Executive Management Console for products, bespoke stitching, orders, coupons, and boutique analytics.',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/images/nalmara_emblem.png', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/images/nalmara_emblem.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Alex+Brush&family=Playfair+Display:ital,wght@0,400..700;1,400..700&family=Plus+Jakarta+Sans:wght@400..700&display=swap"
        />
      </head>
      <body className="font-sans min-h-screen text-[#2B1726] antialiased overflow-x-clip">
        <AdminLayoutWrapper>{children}</AdminLayoutWrapper>
      </body>
    </html>
  );
}
