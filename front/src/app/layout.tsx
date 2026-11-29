import type { Metadata } from "next";
import { Geist, Inter } from "next/font/google";

import "@/components/arc/foundation.css";
import "./globals.css";

import { Providers } from "./providers";

const geist = Geist({
    display: "swap",
    subsets: ["latin"],
    variable: "--font-geist",
});

const inter = Inter({
    display: "swap",
    subsets: ["cyrillic", "latin"],
    variable: "--font-inter",
});

export const metadata: Metadata = {
    applicationName: "KNTista",
    description: "Учёт активностей и подготовка отчётов профбюро",
    title: "KNTista",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    return (
        <html lang="ru" suppressHydrationWarning>
            <body className={`${geist.variable} ${inter.variable}`}>
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
