import type { ReactNode } from "react";

import "./globals.css";
import LayoutProvider from "@/components/LayoutProvider";
import { themeScript } from "@/features/theme/theme";
import { bootScript } from "@/ui/boot-script";

export const metadata = {
  title: "Windzard Technologies Private Limited",
  description: "HRMS for Windzard Technologies Private Limited",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the inline script sets the `dark` class before React hydrates
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript + bootScript }} />
      </head>
      <body>
        <LayoutProvider>{children}</LayoutProvider>
      </body>
    </html>
  );
}
