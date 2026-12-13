import type { Metadata } from 'next';
import { Playfair_Display, Plus_Jakarta_Sans, Alex_Brush } from 'next/font/google';
import './globals.css';
import { AdminLayoutWrapper } from '../components/layout/AdminLayoutWrapper';

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const alexBrush = Alex_Brush({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-signature',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_ADMIN_URL || 'https://admin-nalmarafashion.vercel.app'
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
    <html
      lang="en"
      className={`${playfairDisplay.variable} ${plusJakartaSans.variable} ${alexBrush.variable}`}
    >
      <body className="font-sans min-h-screen text-[#2B1726] antialiased overflow-x-clip">
        <AdminLayoutWrapper>{children}</AdminLayoutWrapper>
      </body>
    </html>
  );
}
