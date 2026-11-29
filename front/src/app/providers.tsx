"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

/** Arc's dark theme is selected with data-theme on the html element. */
export function Providers({ children }: { children: ReactNode }) {
    return (
        <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
            {children}
        </ThemeProvider>
    );
}
