import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Cinzel, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cinzel = Cinzel({
  variable: "--font-cinzel-var",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant-var",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta-var",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F4EE" },
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
  ],
};

export const metadata: Metadata = {
  title: "I.G.A.V. — Sistema de Alquiler de Trajes y Vestidos de Gala",
  description: "Plataforma integral de alquiler de vestidos de gala, ternos, sastrería a medida y control de lavandería.",
  appleWebApp: {
    capable: true,
    title: "I.G.A.V. Gala",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/igav-icon.svg?v=2", type: "image/svg+xml" },
    ],
    shortcut: "/igav-icon.svg?v=2",
    apple: "/igav-icon.svg?v=2",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} ${cormorant.variable} ${plusJakarta.variable} h-full antialiased selection:bg-[var(--accent-gold-light)] selection:text-[var(--text-primary)]`}
    >
      <body className="min-h-full flex flex-col font-sans-editorial" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
