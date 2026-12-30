import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans,
  Noto_Sans_Devanagari,
  Source_Serif_4,
} from "next/font/google";
import { SITE_URL } from "@/lib/posts";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const devanagari = Noto_Sans_Devanagari({
  variable: "--font-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
});

const serifEditorial = Source_Serif_4({
  variable: "--font-serif-editorial",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  title: {
    default: "The Kathua Express — Hyperlocal News, NH-44 & Civic Tracker",
    template: "%s | The Kathua Express",
  },
  description:
    "The Kathua Express — District Kathua's clean, ad-free local news platform: Tehsil-wise updates, NH-44 & Bani road status, power alerts, Awaaz Kathua citizen tracker, and verified notices.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/images/kathua-express-mic-logo.jpg",
    apple: "/images/kathua-express-mic-logo.jpg",
  },
  openGraph: {
    title: "The Kathua Express — Voice of Kathua",
    description:
      "30-second verified news briefs, live highway & power alerts, and civic issue tracking across all Kathua tehsils.",
    type: "website",
    locale: "en_IN",
    siteName: "The Kathua Express",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF9F6" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1116" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('kathua_express_theme');
    if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
    if (
      window.location.pathname === '/' &&
      sessionStorage.getItem('ke_intro_seen') !== '1' &&
      !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      document.documentElement.classList.add('ke-intro-pending');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${devanagari.variable} ${serifEditorial.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--bg-paper)] text-[var(--text-ink)] selection:bg-[#C81E1E]/15 selection:text-[#991B1B] dark:selection:bg-red-500/25 dark:selection:text-red-200">
        {children}
      </body>
    </html>
  );
}
