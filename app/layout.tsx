import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuShare",
  description: "Document sharing platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>
          <header className="p-4 bg-gray-800 text-white flex gap-4">
            <Link href="/">Home</Link>
            <Link href="/documents">Documents</Link>
            <Link href="/upload">Upload</Link>
          </header>
          <main className="p-4">{children}</main>
        </body>
      </html>
    </ClerkProvider>
  );
}
