import type { ReactNode } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/features/theme/theme-toggle";
import { BrandMark } from "@/ui/brand-mark";

type AuthLayoutProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** extra content under the card (e.g. the demo accounts) */
  below?: ReactNode;
};

export function AuthLayout({ title, subtitle, children, below }: AuthLayoutProps) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center overflow-hidden bg-canvas px-4 py-8">
      {/* watermark: decorative only, sits behind the cards */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center">
        <BrandMark
          variant="wordmark"
          fallback="none"
          width={900}
          height={900}
          priority
          className="h-auto w-[min(90vw,780px)] opacity-[0.06] dark:brightness-0 dark:invert"
        />
      </div>

      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 my-auto flex w-full max-w-md flex-col gap-4 py-8">
        <Card className="w-full">
          <CardHeader className="items-center text-center">
            <BrandMark variant="wordmark" alt="Windzard" width={160} height={44} className="mb-2 h-9 w-auto dark:brightness-0 dark:invert" />
            <CardTitle className="text-xl">{title}</CardTitle>
            {subtitle && <CardDescription>{subtitle}</CardDescription>}
          </CardHeader>
          <CardContent className="flex flex-col gap-5">{children}</CardContent>
        </Card>
        {below}
      </div>

      <p className="relative z-10 text-center text-xs text-muted">© Windzard Technologies Private Limited</p>
    </main>
  );
}
