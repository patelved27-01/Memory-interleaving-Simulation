import type { Metadata } from "next";
import { Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk"
});

export const metadata: Metadata = {
  title: "Interactive 3D Memory Interleaving Simulator",
  description: "Educational simulator for memory interleaving, bank conflicts, conflict resolution, and HBM behavior."
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning className={`${spaceGrotesk.variable} bg-deep text-slate-100`}>
        {children}
      </body>
    </html>
  );
}
