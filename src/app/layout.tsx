import type { Metadata } from 'next';
import './globals.css';
import { PRODUCT } from '@/config/app';

export const metadata: Metadata = {
  title: PRODUCT.name,
  description: 'Frontend-only demonstration',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
