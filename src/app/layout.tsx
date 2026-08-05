import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trendyol Market Research",
  description: "Local Trendyol market research and Excel report automation",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="topnav">
          <div className="inner">
            <span className="brand">TRENDYOL MARKET RESEARCH</span>
            <Link className="navlink" href="/dashboard">
              Dashboard
            </Link>
            <Link className="navlink" href="/keywords">
              Keywords
            </Link>
            <Link className="navlink" href="/analyses">
              Analysis History
            </Link>
          </div>
        </nav>
        <div className="shell">{children}</div>
      </body>
    </html>
  );
}
