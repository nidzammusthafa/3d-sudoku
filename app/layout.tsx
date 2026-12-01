import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'KUBO — Architectural 3D Sudoku',
  description:
    'Interactive 3D spatial Sudoku puzzle game featuring volumetric Cube 4x4x4 and sculpted Monolith 9x9 modes, three real-time visual and procedural audio themes (Normal Studio, Battle Tactical, Cute Pastel), and mobile-first touch ergonomics.',
  openGraph: {
    title: 'KUBO — Architectural 3D Sudoku',
    description:
      'Interactive 3D spatial Sudoku puzzle game featuring volumetric Cube 4x4x4 and sculpted Monolith 9x9 modes, three real-time visual and procedural audio themes (Normal Studio, Battle Tactical, Cute Pastel), and mobile-first touch ergonomics.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KUBO — Architectural 3D Sudoku',
    description:
      'Interactive 3D spatial Sudoku puzzle game featuring volumetric Cube 4x4x4 and sculpted Monolith 9x9 modes, three real-time visual and procedural audio themes (Normal Studio, Battle Tactical, Cute Pastel), and mobile-first touch ergonomics.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body
        suppressHydrationWarning
        className="font-sans antialiased overflow-hidden select-none"
      >
        {children}
      </body>
    </html>
  );
}
