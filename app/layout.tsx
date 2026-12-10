import type { Metadata } from "next";
import { Caveat, Geist, Space_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Logo } from "../components/shell/Logo";
import { NavLinks } from "../components/shell/NavLinks";
import { SiteNotes } from "../components/shell/SiteNotes";
import { TopBar } from "../components/shell/TopBar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://stock-nft-market-web.vercel.app"),
  title: "Stoock",
  description: "NFTs priced in tokenized stocks. Mint and trade NFTs with NVDAc, AAPLc and other tokenized stocks on Base.",
  openGraph: {
    title: "Stoock",
    description: "NFTs priced in tokenized stocks, on Base.",
    siteName: "Stoock",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Stoock",
    description: "NFTs priced in tokenized stocks, on Base.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${spaceMono.variable} ${caveat.variable} antialiased`}
      >
        <Providers>
          <div className="flex min-h-screen">
            <aside className="sticky top-0 hidden h-screen w-24 shrink-0 flex-col items-center gap-6 bg-[#0c0d0f] py-4 text-white md:flex">
              <Logo size={80} />
              <NavLinks variant="sidebar" />
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar />
              <main className="board flex-1 overflow-x-clip p-4 pb-24 sm:p-8 md:pb-8">
                {children}
                <SiteNotes />
              </main>
            </div>
          </div>

          <nav className="fixed inset-x-0 bottom-0 z-40 bg-[#0c0d0f] text-white md:hidden">
            <NavLinks variant="bottom" />
          </nav>
        </Providers>
      </body>
    </html>
  );
}