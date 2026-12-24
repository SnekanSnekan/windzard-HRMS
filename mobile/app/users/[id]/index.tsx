import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { deleteUser, formFieldRules, getUser, refLabel, userKeys, userName, userRights, type UserDoc } from '../../../src/api/users';
import { Icon } from '../../../src/components/icon';
import { ScreenFrame } from '../../../src/components/screen-frame';
import { Avatar, DetailRow } from '../../../src/components/ui';
import { formatDate } from '../../../src/lib/format';
import { useAccess, useUser } from '../../../src/lib/session';
import { useColors } from '../../../src/theme/theme';
import { radius, type } from '../../../src/theme/type';
import { Badge, Button, Card, EmptyState, ErrorBox, Segmented, Skeleton, useConfirm, useToast } from '../../../src/ui/components';
import { HeaderPill } from '../../../src/ui/request-parts';
import {
  choiceLabel,
  EDUCATION,
  EMP_EXP_FIELD,
  EXPERIENCE,
  HIDDEN_FIELDS,
  IDENTITY_FIELDS,
  RECORD_TABS,
  sectionOf,
  type Field,
} from '../../../src/users/fields';

// One user — the web's record page (/users/:id, HR-EMP:view): an identity card, then the
// record grouped as the web's record layout (Work, Personal, Salary, Experience, Documents).
// Edit for HR-EMP:edit; Delete for HR-EMP:delete (never yourself, as the API refuses it).

function display(f: Field, raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (Array.isArray(raw)) return raw.map((v) => (typeof v === 'object' ? refLabel(v) : choiceLabel(f, String(v)))).join(', ');
  if (typeof raw === 'object') return refLabel(raw);
  if (f.kind === 'date') return formatDate(String(raw));
  return choiceLabel(f, String(raw));
}

const initialsOf = (u: UserDoc) => `${u.firstName?.[0] ?? ''}${u.lastName?.[0] ?? ''}`.toUpperCase() || '•';

export default function UserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const me = useUser();
  const rights = userRights(useAccess());
  const { hidden } = formFieldRules(rights, true);
  const [tab, setTab] = useState('work');

  const user = useQuery({ queryKey: userKeys.one(id), queryFn: () => getUser(id), enabled: rights.view && Boolean(id) });

  const remove = useMutation({
    mutationFn: () => deleteUser(id),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: userKeys.all });
      toast(res.message ?? 'User deleted');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  async function onDelete() {
    const ok = await confirm({ title: 'Are you sure you want to delete this record?', confirmLabel: 'Yes', cancelLabel: 'No', variant: 'danger' });
    if (ok) remove.mutate();
  }

  if (!rights.view) {
    return (
      <ScreenFrame title="User">
        <EmptyState title="No access">You don't have permission to view Users.</EmptyState>
      </ScreenFrame>
    );
  }

  const u = user.data;
  const tabs = RECORD_TABS.filter((t) => t.id !== 'pay' || rights.payView).map((t) => ({ id: t.id, label: t.label }));
  const active = RECORD_TABS.find((t) => t.id === tab) ?? RECORD_TABS[0]!;

  const rows = (fields: Field[]) =>
    fields
      .filter((f) => !hidden.has(f.name) && !HIDDEN_FIELDS.includes(f.name))
      .map((f) => <DetailRow key={f.name} label={f.label.trim()} value={display(f, u?.[f.name]) || '—'} />);

  const repeaterRows = (items: unknown, fields: Field[]) => {
    const list = Array.isArray(items) ? (items as Record<string, unknown>[]) : [];
    if (!list.length) return <Text style={[type.meta, { color: c['ink-muted'] }]}>No details added.</Text>;
    return list.map((item, i) => (
      <View key={i} style={[s.entry, i > 0 && { borderTopWidth: 1, borderColor: c.line }]}>
        {fields.map((f) => (
          <DetailRow key={f.name} label={f.label.trim()} value={item[f.name] == null || item[f.name] === '' ? '—' : String(item[f.name])} />
        ))}
      </View>
    ));
  };

  const cardBody = (card: (typeof active.cards)[number]) => {
    if (!u) return null;
    switch (card.body) {
      case 'basic-rest':
        return rows((sectionOf('basic')?.fields ?? []).filter((f) => !IDENTITY_FIELDS.includes(f.name)));
      case 'section':
        return rows(sectionOf(card.section ?? '')?.fields ?? []);
      case 'education':
        return repeaterRows(u.education, EDUCATION.fields);
      case 'experience':
        return (
          <>
            <DetailRow label={EMP_EXP_FIELD.label} value={display(EMP_EXP_FIELD, u.empExpDetails) || '—'} />
            {u.empExpDetails === 'experienced' ? repeaterRows(u.exEmployement, EXPERIENCE.fields) : null}
          </>
        );
      case 'checklist':
        return rows(sectionOf('checklist')?.fields ?? []);
    }
  };

  const isSelf = me?._id === id;

  return (
    <ScreenFrame
      title="User"
      onRefresh={() => void user.refetch()}
      refreshing={user.isRefetching}
      headerRight={rights.edit && u ? <HeaderPill label="Edit" onPress={() => router.push(`/users/${id}/edit`)} /> : undefined}
    >
      {user.isPending ? (
        <>
          <Skeleton height={140} label="Loading user" />
          <Skeleton height={240} />
        </>
      ) : user.isError ? (
        <ErrorBox message={user.error.message} onRetry={() => void user.refetch()} />
      ) : !u ? (
        <EmptyState title="User not found" />
      ) : (
        <>
          <View style={[s.hero, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Avatar initials={initialsOf(u)} size={64} />
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Text style={[type.section, { color: c.ink, textAlign: 'center' }]}>{[u.titles, userName(u)].filter(Boolean).join(' ')}</Text>
              {u.activeStatus ? (
                <Badge tone={u.activeStatus === 'active' ? 'success' : 'neutral'}>{u.activeStatus === 'active' ? 'Active' : 'Inactive'}</Badge>
              ) : null}
            </View>
            <View style={{ alignSelf: 'stretch' }}>
              <DetailRow label="User Code" value={u.userCode || '—'} />
              <DetailRow label="Email" value={u.email || '—'} />
              <DetailRow label="Mobile Number" value={u.mobileNumber || '—'} />
              <DetailRow label="Work Location" value={refLabel(u.workLocation) || '—'} />
              <DetailRow label="Joined Date" value={u.joinedDate ? formatDate(u.joinedDate) : '—'} />
            </View>
          </View>

          <Segmented options={tabs} value={tab} onChange={setTab} />

          {active.cards.map((card) => (
            <Card key={card.title} style={{ gap: 4 }}>
              <Text style={[type.item, { color: c.ink, marginBottom: 4 }]}>{card.title}</Text>
              {cardBody(card)}
            </Card>
          ))}

          {rights.remove && !isSelf ? (
            <Button
              label="Delete user"
              variant="danger"
              busy={remove.isPending}
              onPress={() => void onDelete()}
              icon={(fg) => <Icon name="x" size={18} color={fg} />}
            />
          ) : null}
        </>
      )}
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 12, borderRadius: radius.xl, borderWidth: 1, padding: 20 },
  entry: { paddingTop: 8, gap: 2 },
});
