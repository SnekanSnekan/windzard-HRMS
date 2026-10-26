"use client";

import { UserCog } from "lucide-react";

import { ProfileForm } from "@/features/profile/profile-form";
import { useSessionUser } from "@/queries/dashboard";
import { Page } from "@/ui/page";
import { Appearance } from "./appearance";
import { ChangePassword } from "./change-password";
import { CardHeading, SettingsCard } from "./settings-card";

export function SettingsPage() {
  const { user } = useSessionUser();
  return (
    <Page title="Settings" description="Account, security and appearance">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <SettingsCard aria-labelledby="account-heading">
            <CardHeading id="account-heading" icon={UserCog} title="Account settings" description={user.email} />
            <div className="mt-4">
              <ProfileForm idPrefix="settings" />
            </div>
          </SettingsCard>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Appearance />
          <ChangePassword />
        </div>
      </div>
    </Page>
  );
}

