import type { Metadata } from "next";
import { IBM_Plex_Sans, Sora } from "next/font/google";
import { PrefsProvider } from "@/components/PrefsProvider";
import "./globals.css";

const display = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const body = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Nexus One",
  description: "Enterprise customer success platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body className="antialiased">
        <PrefsProvider>{children}</PrefsProvider>
      </body>
    </html>
  );
}
