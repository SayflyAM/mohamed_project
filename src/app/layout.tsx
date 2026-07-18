import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import Navbar from "@/components/Navbar";
import "./globals.css";

const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "لمسات معمارية | إدارة المخزون والفواتير",
  description:
    "نظام إدارة المخزون والمبيعات والفواتير لشركة لمسات معمارية — مواد البناء والديكور",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} h-full`}>
      <body className="page-bg min-h-full font-sans antialiased text-stone-900">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-stone-200/80 bg-white/50 py-4 text-center text-xs text-stone-500">
          © {new Date().getFullYear()} شركة لمسات معمارية — جميع الحقوق محفوظة
        </footer>
      </body>
    </html>
  );
}
