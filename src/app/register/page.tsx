import type { Metadata } from "next";

import { LoginLayout } from "@/features/auth/login-layout";
import { RegisterForm } from "@/features/auth/register-form";

export const metadata: Metadata = { title: "Create account | Windzard" };

export default function RegisterPage() {
  return (
    <LoginLayout greeting="Join Windzard!" intro="Create your account to access your dashboard and manage your work efficiently.">
      <RegisterForm />
    </LoginLayout>
  );
}
