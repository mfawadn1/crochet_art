import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SessionProviderWrapper from "@/components/SessionProviderWrapper";
import { CartProvider } from "@/components/CartContext";
import HideOnAdmin from "@/components/HideOnAdmin";

const inter = Inter({ subsets: ["latin"], variable: '--font-inter' });
const playfair = Playfair_Display({ subsets: ["latin"], variable: '--font-playfair' });

export const metadata: Metadata = {
  title: "Crochet Art | Custom Handmade Crochet in Pakistan",
  description: "Beautiful, handmade custom crochet items delivered across Pakistan. Order your custom amigurumi, bags, blankets, and more.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body>
        <SessionProviderWrapper>
          <CartProvider>
            <HideOnAdmin><Navbar /></HideOnAdmin>
            <main style={{ minHeight: 'calc(100vh - 140px)' }}>
              {children}
            </main>
            <HideOnAdmin><Footer /></HideOnAdmin>
          </CartProvider>
        </SessionProviderWrapper>
      </body>
    </html>
  );
}
