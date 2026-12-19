import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import AppShell from "@/components/layout/AppShell";
import BootLoader from "@/components/BootLoader";
import { Analytics } from "@vercel/analytics/next";
import { APP_ORIGIN } from "@/lib/constants";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_ORIGIN),
  title: "SolveHub — Computational Canvas & Universal Calculators",
  description: "Client-side computational notepad and calculator library with live structured ledger.",
  alternates: {
    canonical: APP_ORIGIN,
  },
  openGraph: {
    title: "SolveHub — Computational Canvas & Universal Calculators",
    description: "Client-side computational notepad and calculator library with live structured ledger.",
    url: APP_ORIGIN,
    siteName: "SolveHub",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SolveHub — Computational Canvas & Universal Calculators",
    description: "Client-side computational notepad and calculator library with live structured ledger.",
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
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem('solvehub_booted')){document.documentElement.classList.add('solvehub-booted');}}catch(e){}`,
          }}
        />
      </head>
      <body className="h-full w-full overflow-hidden bg-[var(--background)] text-[var(--foreground)] transition-colors duration-200">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
          <BootLoader />
          <AppShell>
            {children}
          </AppShell>
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}
