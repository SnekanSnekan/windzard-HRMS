import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { amount, listPayslips, payslipKeys, payslipTone, type Payslip } from '../src/api/payslips';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { SectionTitle } from '../src/components/ui';
import { canAny } from '../src/lib/can';
import { formatMonth, formatRupees } from '../src/lib/format';
import { useAccess, useUser } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { Badge, EmptyState, ErrorBox, ListItem, Skeleton } from '../src/ui/components';
import { Pager, usePagedRows } from '../src/ui/pagination';
import { HeaderPill } from '../src/ui/request-parts';

// Payslips (web: "My payslips" / "All payslips"). The latest month as the charcoal hero card,
// then every month. HR (PY-PSL:create) gets "New"; edit / delete sit on the payslip itself.


export default function PayslipsScreen() {
  const c = useColors();
  const router = useRouter();
  const user = useUser();
  const access = useAccess();
  const allRows = canAny(access, ['PY-PSL:view']);
  const scope = allRows ? 'all' : 'mine';
  const q = useQuery({
    queryKey: payslipKeys.list(scope),
    queryFn: () => listPayslips(scope, user?._id),
  });

  // the hero is always the person's own latest, even for HR who sees everyone's in the list
  const mine = q.data?.filter((p) => (p.user && typeof p.user === 'object' ? p.user._id : p.user) === user?._id);
  const latest = mine?.[0];
  const list = usePagedRows(q.data ?? []);
  const open = (p: Payslip) => router.push({ pathname: '/payslips/[id]', params: { id: p._id } });

  return (
    <ScreenFrame
      title="Payslips"
      subtitle={allRows ? 'All payslips' : 'My payslips'}
      back={false}
      titleRight={canAny(access, ['PY-PSL:create']) ? <HeaderPill label="New" onPress={() => router.push('/payslips/new')} /> : undefined}
      onRefresh={() => void q.refetch()}
      refreshing={q.isRefetching}
    >
      {q.isPending ? (
        <>
          <Skeleton height={168} label="Loading payslips" />
          <Skeleton />
          <Skeleton />
        </>
      ) : q.isError ? (
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      ) : !q.data.length ? (
        <EmptyState title="No payslips yet">Your payslips appear here once HR generates them.</EmptyState>
      ) : (
        <>
          {latest ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Latest payslip, ${formatMonth(latest.payslipDateAndTime)}, net pay ${formatRupees(amount(latest.netEarnings))}`}
              onPress={() => open(latest)}
              style={({ pressed }) => [s.hero, { backgroundColor: c.hero }, pressed && { opacity: 0.9 }]}
            >
              <View style={s.heroTop}>
                <Text style={[type.overline, { color: 'rgba(255,255,255,0.7)' }]}>Latest payslip</Text>
                <Icon name="chevron" size={18} color="rgba(255,255,255,0.7)" />
              </View>
              <Text style={[type.section, { color: '#ffffff' }]}>{formatMonth(latest.payslipDateAndTime)}</Text>
              <View style={{ gap: 2 }}>
                <Text style={[type.caption, { color: 'rgba(255,255,255,0.7)' }]}>Net Earnings</Text>
                <Text style={[type.hero, { color: '#ffffff' }]}>{formatRupees(amount(latest.netEarnings))}</Text>
              </View>
              <View style={[s.heroRow, { borderTopColor: 'rgba(255,255,255,0.14)' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[type.caption, { color: 'rgba(255,255,255,0.7)' }]}>Total Earnings</Text>
                  <Text style={[type.bodyMedium, type.tabular, { color: '#ffffff' }]}>{formatRupees(amount(latest.totalEarnings))}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[type.caption, { color: 'rgba(255,255,255,0.7)' }]}>Total Deductions</Text>
                  <Text style={[type.bodyMedium, type.tabular, { color: '#ffffff' }]}>{formatRupees(amount(latest.totalDeductions))}</Text>
                </View>
              </View>
            </Pressable>
          ) : null}

          <SectionTitle>{allRows ? 'All payslips' : 'All months'}</SectionTitle>
          <View style={{ gap: 10 }}>
            {list.rows.map((p) => {
              const who = p.user && typeof p.user === 'object' ? `${p.user.firstName ?? ''} ${p.user.lastName ?? ''}`.trim() : '';
              return (
                <ListItem
                  key={p._id}
                  title={formatMonth(p.payslipDateAndTime)}
                  subtitle={`Net ${formatRupees(amount(p.netEarnings))}`}
                  meta={allRows && who ? who : undefined}
                  accessibilityLabel={`${formatMonth(p.payslipDateAndTime)}${allRows && who ? `, ${who}` : ''}, net ${formatRupees(amount(p.netEarnings))}`}
                  onPress={() => open(p)}
                  right={p.status ? <Badge tone={payslipTone(p.status)}>{p.status}</Badge> : <Icon name="chevron" size={18} color={c['ink-muted']} />}
                />
              );
            })}
          </View>
          <Pager {...list.pager} always />
        </>
      )}
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: 20, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroRow: { flexDirection: 'row', gap: 12, borderTopWidth: 1, paddingTop: 12 },
});
