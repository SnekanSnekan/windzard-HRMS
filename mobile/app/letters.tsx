import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { letterKeys, letterTitle, listMyLetters, isOfferLetter } from '../src/api/letters';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { IconBubble } from '../src/components/ui';
import { canAny } from '../src/lib/can';
import { formatDate, noNil } from '../src/lib/format';
import { useAccess } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { Badge, EmptyState, ErrorBox, ListItem, Skeleton } from '../src/ui/components';
import { Pager, usePagedRows } from '../src/ui/pagination';
import { HeaderPill } from '../src/ui/request-parts';

// Employee Letters: the signed-in person's own letters (SS-LTR; LT-ISS sees all, as the web).
// GET /api/employee-letters — the server narrows the list to the caller for self-service.

export default function LettersScreen() {
  const c = useColors();
  const router = useRouter();
  const access = useAccess();
  const allowed = canAny(access, ['SS-LTR:view', 'LT-ISS:view']);
  const letters = useQuery({ queryKey: letterKeys.mine, queryFn: listMyLetters, enabled: allowed });
  const list = usePagedRows(letters.data ?? []);

  return (
    <ScreenFrame
      title="Employee Letters"
      subtitle={canAny(access, ['LT-ISS:view']) ? 'Offer and relieving letters' : 'Your offer and relieving letters'}
      titleRight={canAny(access, ['LT-ISS:create']) ? <HeaderPill label="New" onPress={() => router.push('/letters/new')} /> : undefined}
      onRefresh={allowed ? () => void letters.refetch() : undefined}
      refreshing={letters.isRefetching}
    >
      {!allowed ? (
        <EmptyState title="No access">Your role cannot view employee letters.</EmptyState>
      ) : letters.isPending ? (
        <>
          <Skeleton height={76} label="Loading letters" />
          <Skeleton height={76} />
          <Skeleton height={76} />
        </>
      ) : letters.isError ? (
        <ErrorBox message={letters.error.message} onRetry={() => void letters.refetch()} />
      ) : letters.data.length === 0 ? (
        <EmptyState title="No letters yet">Letters HR issues to you will show here.</EmptyState>
      ) : (
        <>
          {list.rows.map((l) => (
            <ListItem
              key={l._id}
              title={letterTitle(l.letterType)}
              subtitle={`Issued ${formatDate(l.createdAt)}`}
              meta={noNil(l.reason) || undefined}
              accessibilityLabel={`${letterTitle(l.letterType)}, issued ${formatDate(l.createdAt)}`}
              left={<IconBubble name="file" size={40} fg={c['accent-ink']} bg={c.accent} />}
              right={
                <>
                  <Badge tone={isOfferLetter(l.letterType) ? 'warning' : 'neutral'}>{isOfferLetter(l.letterType) ? 'Offer' : 'Relieving'}</Badge>
                  <Icon name="chevron" size={18} color={c['ink-muted']} />
                </>
              }
              onPress={() => router.push({ pathname: '/letters/[id]', params: { id: l._id } })}
            />
          ))}
          <Pager {...list.pager} />
        </>
      )}
    </ScreenFrame>
  );
}
