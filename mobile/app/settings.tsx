import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { ApiError } from '../src/api/client';
import { changePassword, getCurrentUser, updateUser, userKeys } from '../src/api/users';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { ThemeSwitch } from '../src/components/theme-switch';
import { SectionTitle } from '../src/components/ui';
import { can } from '../src/lib/can';
import { restoreSession, useAccess, useUser } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { type } from '../src/theme/type';
import { Button, Card, ErrorBox, Skeleton, TextField, useToast } from '../src/ui/components';
import { PasswordInput, StrengthMeter } from '../src/users/controls';
import { passwordError, passwordScore } from '../src/users/fields';

// Settings — the web's /settings: account details (SS-PRF:edit, PUT /api/users/register on
// yourself), appearance (Light / Dark / System) and change password
// (POST /api/users/change-password). Labels and messages as the web's.

const NAME_RE = /^[\p{L}\s.'-]+$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Profile = { firstName: string; lastName: string; email: string; mobileNumber: string; address: string };

function profileErrors(p: Profile): Partial<Record<keyof Profile, string>> {
  const e: Partial<Record<keyof Profile, string>> = {};
  const first = p.firstName.trim();
  if (!first) e.firstName = 'First name is required';
  else if (first.length < 2) e.firstName = 'First name must be at least 2 characters';
  else if (first.length > 60) e.firstName = 'First name must be 60 characters or fewer';
  else if (!NAME_RE.test(first)) e.firstName = "Use letters, spaces and . - ' only";
  const last = p.lastName.trim();
  if (last.length > 60) e.lastName = 'Last name must be 60 characters or fewer';
  else if (last && !NAME_RE.test(last)) e.lastName = "Use letters, spaces and . - ' only";
  const email = p.email.trim();
  if (!email) e.email = 'Email is required';
  else if (!EMAIL_RE.test(email.toLowerCase())) e.email = 'Enter a valid email';
  if (p.mobileNumber && !/^\d{10}$/.test(p.mobileNumber)) e.mobileNumber = 'Enter a 10-digit number';
  if (p.address.length > 250) e.address = 'Address must be 250 characters or fewer';
  return e;
}

function AccountForm() {
  const toast = useToast();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: userKeys.me, queryFn: getCurrentUser });
  const [p, setP] = useState<Profile | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Profile, string>>>({});

  useEffect(() => {
    if (me.data && !p) {
      setP({
        firstName: me.data.firstName ?? '',
        lastName: me.data.lastName ?? '',
        email: me.data.email ?? '',
        mobileNumber: me.data.mobileNumber ?? '',
        address: me.data.address ?? '',
      });
    }
  }, [me.data, p]);

  const save = useMutation({
    mutationFn: (v: Profile) =>
      updateUser(me.data!._id, {
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        email: v.email.trim(),
        address: v.address.trim(),
        ...(v.mobileNumber ? { mobileNumber: v.mobileNumber } : {}),
      }),
    onSuccess: () => {
      toast('Profile updated');
      void qc.invalidateQueries({ queryKey: userKeys.all });
      void restoreSession();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  if (me.isPending) return <Skeleton height={260} label="Loading your details" />;
  if (me.isError) return <ErrorBox message={me.error.message} onRetry={() => void me.refetch()} />;
  if (!p) return null;

  const set = (k: keyof Profile) => (v: string) => {
    setP((cur) => (cur ? { ...cur, [k]: v } : cur));
    setErrors((cur) => ({ ...cur, [k]: undefined }));
  };

  function submit() {
    if (!p) return;
    const e = profileErrors(p);
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    save.mutate(p);
  }

  return (
    <>
      <TextField label="First Name" required value={p.firstName} onChangeText={set('firstName')} error={errors.firstName} maxLength={60} autoCapitalize="words" />
      <TextField label="Last Name" value={p.lastName} onChangeText={set('lastName')} error={errors.lastName} maxLength={60} autoCapitalize="words" />
      <TextField label="Email" required value={p.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <TextField
        label="Mobile Number"
        value={p.mobileNumber}
        onChangeText={(v) => set('mobileNumber')(v.replace(/\D/g, ''))}
        error={errors.mobileNumber}
        keyboardType="phone-pad"
        maxLength={10}
      />
      <TextField label="Address" value={p.address} onChangeText={set('address')} error={errors.address} multiline maxLength={250} />
      <Button label="Save changes" busy={save.isPending} onPress={submit} />
    </>
  );
}

type Pw = { current: string; next: string; confirm: string };

function PasswordForm() {
  const toast = useToast();
  const [v, setV] = useState<Pw>({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof Pw, string>>>({});

  const save = useMutation({
    mutationFn: (x: Pw) => changePassword(x.current, x.next),
    onSuccess: (res) => {
      toast(res.message ?? 'Password changed');
      setV({ current: '', next: '', confirm: '' });
      setErrors({});
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && /current password/i.test(e.message)) setErrors({ current: e.message });
      else toast(e.message, 'danger');
    },
  });

  const set = (k: keyof Pw) => (x: string) => {
    setV((cur) => ({ ...cur, [k]: x }));
    setErrors((cur) => ({ ...cur, [k]: undefined }));
  };

  function submit() {
    const e: Partial<Record<keyof Pw, string>> = {};
    if (!v.current) e.current = 'Current password is required';
    const nextErr = passwordError(v.next);
    if (nextErr) e.next = nextErr;
    else if (v.next === v.current) e.next = 'New password must be different from the current one';
    if (!v.confirm) e.confirm = 'Confirm your new password';
    else if (v.confirm !== v.next) e.confirm = 'Passwords do not match';
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    save.mutate(v);
  }

  return (
    <>
      <PasswordInput label="Current Password" required value={v.current} onChangeText={set('current')} error={errors.current} autoComplete="current-password" />
      <PasswordInput
        label="New Password"
        required
        value={v.next}
        onChangeText={set('next')}
        error={errors.next}
        hint="At least 8 characters with upper and lower case, a number and a symbol."
      />
      <StrengthMeter score={passwordScore(v.next)} show={v.next.length > 0} />
      <PasswordInput label="Confirm New Password" required value={v.confirm} onChangeText={set('confirm')} error={errors.confirm} />
      <Button label="Change password" busy={save.isPending} onPress={submit} icon={(fg) => <Icon name="lock" size={18} color={fg} />} />
    </>
  );
}

export default function SettingsScreen() {
  const c = useColors();
  const user = useUser();
  const canEditProfile = can(useAccess(), 'SS-PRF', 'edit');
  if (!user) return null;

  return (
    <ScreenFrame title="Settings" subtitle="Your account, appearance and password">
      <Card style={{ gap: 14 }}>
        <SectionTitle>Account settings</SectionTitle>
        {canEditProfile ? (
          <AccountForm />
        ) : (
          <Text style={[type.body, { color: c['ink-2'] }]}>Your account details are read-only.</Text>
        )}
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionTitle>Appearance</SectionTitle>
        <ThemeSwitch />
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionTitle>Change password</SectionTitle>
        <PasswordForm />
      </Card>
    </ScreenFrame>
  );
}
