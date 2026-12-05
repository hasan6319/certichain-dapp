import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "CertiChain — Verifiable Academic Credentials",
  description: "Issue and instantly verify tamper-proof university credentials on Ethereum.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header />
          <main className="container">{children}</main>
          <footer className="footer container">
            CertiChain · Only document hashes are stored on-chain — your files never leave your browser.
          </footer>
        </Providers>
      </body>
    </html>
  );
}
