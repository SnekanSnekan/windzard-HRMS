"use client";

import { Bell, Info, UserCog } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ProfileForm } from "@/features/profile/profile-form";
import { demoAccounts } from "@/lib/demo";
import { useSessionUser } from "@/queries/dashboard";
import { Page } from "@/ui/page";
import { Appearance } from "./appearance";
import { ChangePassword } from "./change-password";
import { useNotificationPrefs, type NotificationKey } from "./notification-store";
import { CardHeading, SettingsCard } from "./settings-card";

const notificationOptions: { key: NotificationKey; label: string; description: string }[] = [
  { key: "email", label: "Email updates", description: "Summaries and announcements from Windzard." },
  { key: "leave", label: "Leave requests", description: "When a leave request is approved or declined." },
  { key: "tasks", label: "Task assignments", description: "When a task is assigned to you or changes status." },
  { key: "payslips", label: "Payslips", description: "When a new payslip is ready." },
];

function Notifications() {
  const prefs = useNotificationPrefs((state) => state.prefs);
  const setPref = useNotificationPrefs((state) => state.setPref);
  return (
    <SettingsCard aria-labelledby="notifications-heading">
      <CardHeading id="notifications-heading" icon={Bell} title="Notification preferences" description="Saved on this device. No notifications are sent in the demo." />
      <ul className="mt-4 divide-y divide-line">
        {notificationOptions.map((option) => (
          <li key={option.key} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
              <Label htmlFor={`notify-${option.key}`} className="text-[13px] font-medium text-ink">
                {option.label}
              </Label>
              <p className="text-xs text-muted">{option.description}</p>
            </div>
            <Switch id={`notify-${option.key}`} checked={prefs[option.key]} onCheckedChange={(checked) => setPref(option.key, checked === true)} />
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
}

function DemoInfo() {
  const { user } = useSessionUser();
  return (
    <SettingsCard aria-labelledby="demo-info-heading">
      <CardHeading id="demo-info-heading" icon={Info} title="Demo account information" description="Sample data only. Nothing here reaches a real backend." />
      <ul className="mt-4 flex flex-col gap-3">
        {demoAccounts.map((account) => {
          const current = account.email === user.email;
          return (
            <li key={account.role} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-well p-3 ring-1 ring-line">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-ink">{account.label}</p>
                <p className="truncate text-xs text-muted">{account.email}</p>
                <p className="text-xs text-muted">{account.description}</p>
              </div>
              {current && <Badge variant="secondary" className="bg-brand-50 text-brand">Signed in</Badge>}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted">Password changes and email codes are simulated. Profile edits and preferences stay in this browser.</p>
    </SettingsCard>
  );
}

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
          <Notifications />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Appearance />
          <ChangePassword />
          <DemoInfo />
        </div>
      </div>
    </Page>
  );
}

