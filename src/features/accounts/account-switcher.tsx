"use client";

import { Check, Loader2, ShieldCheck, Undo2, User } from "lucide-react";

import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { fullName } from "@/features/dashboard/lib/metrics";
import { roleLabel } from "@/features/profile/profile-page";
import { useSessionUser, type SessionUser } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import { useCan } from "@/features/rbac/use-permissions";
import { useSwitchAccount, useSwitchableAccounts } from "./use-accounts";

/** Admin first, then the other roles by name. */
function groupByRole(users: SessionUser[]) {
  const groups = new Map<string, SessionUser[]>();
  for (const user of users) groups.set(roleLabel(user), [...(groups.get(roleLabel(user)) ?? []), user]);
  return [...groups].sort(([a], [b]) => Number(b === "Admin") - Number(a === "Admin") || a.localeCompare(b));
}

/**
 * "Switch user" in the account menu: one row per role, its people in a submenu.
 * Shown to a holder of AD-USR:edit, or to one who has switched into another
 * account; the server decides which (src/app/api/users/accounts/route.ts).
 */
export function AccountSwitcher() {
  const { user } = useSessionUser();
  const canSwitch = useCan("AD-USR", "edit");
  const { data, isPending, isError } = useSwitchableAccounts();
  const switchAccount = useSwitchAccount();

  // without AD-USR:edit the menu has no switcher, so it shows neither a loader nor an error for one
  if (!data && !canSwitch) return null;

  const admin = data && data.actorId !== user._id ? data.users.find((account) => account._id === data.actorId) : undefined;
  const switchingTo = switchAccount.isPending ? switchAccount.variables : undefined;

  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel className="uppercase tracking-wider">Switch user</DropdownMenuLabel>
        {isPending && <p className="px-1.5 py-1.5 text-xs text-muted-foreground">Loading…</p>}
        {isError && <p className="px-1.5 py-1.5 text-xs text-destructive">Could not load the users</p>}
        {admin && (
          <DropdownMenuItem
            closeOnClick={false}
            disabled={switchAccount.isPending}
            onClick={() => switchAccount.mutate(admin._id)}
            className="py-1.5 text-[13px] font-medium"
          >
            {switchingTo === admin._id ? <Loader2 className="animate-spin" /> : <Undo2 />}
            <span className="truncate">Back to {fullName(admin)}</span>
          </DropdownMenuItem>
        )}
        {data &&
          groupByRole(data.users).map(([role, people]) => {
            const RoleIcon = role === "Admin" ? ShieldCheck : User;
            const current = role === roleLabel(user);
            return (
              <DropdownMenuSub key={role}>
                <DropdownMenuSubTrigger className={`py-1.5 text-[13px] ${current ? "bg-accent" : ""}`}>
                  <Check className={current ? "text-brand" : "invisible"} aria-hidden="true" />
                  <RoleIcon aria-hidden="true" />
                  <span className="flex-1 truncate font-medium">{role}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{people.length}</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-[min(24rem,var(--available-height))] w-64 max-w-[calc(100vw-2rem)] rounded-2xl p-1.5">
                  {people.map((person) => (
                    <DropdownMenuItem
                      key={person._id}
                      closeOnClick={false}
                      disabled={switchAccount.isPending || person._id === user._id}
                      onClick={() => switchAccount.mutate(person._id)}
                      className="gap-2.5 py-1.5 text-[13px]"
                    >
                      <Avatar person={person} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{fullName(person)}</span>
                        <span className="block truncate text-xs text-muted-foreground">{person.email}</span>
                      </span>
                      {person._id === user._id && <Check className="text-brand" aria-label="Current user" />}
                      {switchingTo === person._id && <Loader2 className="animate-spin" aria-label="Switching" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            );
          })}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
    </>
  );
}
