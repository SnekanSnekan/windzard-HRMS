import type { Metadata } from "next";

import { LoginForm } from "@/features/auth/login-form";
import { LoginLayout } from "@/features/auth/login-layout";

export const metadata: Metadata = { title: "Sign in | Windzard" };

export default function LoginPage() {
  return (
    <LoginLayout>
      <LoginForm />
    </LoginLayout>
  );
}
