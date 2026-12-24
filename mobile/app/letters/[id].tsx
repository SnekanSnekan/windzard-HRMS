import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Print from 'expo-print';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  deleteLetter,
  getLetter,
  isOfferLetter,
  isRelievingLetter,
  letterKeys,
  letterSalary,
  letterTitle,
  named,
  person,
} from '../../src/api/letters';
import { Icon } from '../../src/components/icon';
import { ScreenFrame } from '../../src/components/screen-frame';
import { DetailRow, Overline } from '../../src/components/ui';
import { formatDate, formatRupees } from '../../src/lib/format';
import { letterContent, letterHtml, LETTERHEAD, runs } from '../../src/letters/letter-content';
import { useColors } from '../../src/theme/theme';
import { roles } from '../../src/theme/tokens';
import { type } from '../../src/theme/type';
import { Button, Card, EmptyState, ErrorBox, Skeleton, useConfirm, useToast } from '../../src/ui/components';
import { canAny } from '../../src/lib/can';
import { useAccess } from '../../src/lib/session';

// One employee letter: its details, the letter as the web prints it (default template wording),
// and "Share as PDF" (expo-print → expo-sharing). GET /api/employee-letters/[employeeLetterId].

export default function LetterScreen() {
  const c = useColors();
  const toast = useToast();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const letter = useQuery({ queryKey: letterKeys.one(id), queryFn: () => getLetter(id) });
  const [sharing, setSharing] = useState(false);
  const router = useRouter();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const access = useAccess();
  const canEdit = canAny(access, ['LT-ISS:edit']);
  const canDelete = canAny(access, ['LT-ISS:delete']);
  const remove = useMutation({
    mutationFn: () => deleteLetter(id),
    onSuccess: (message) => {
      toast(message ?? 'Letter deleted');
      void qc.invalidateQueries({ queryKey: ['employee-letters'] });
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });
  async function askDelete() {
    const ok = await confirm({ title: 'Delete this letter?', body: 'This cannot be undone.', confirmLabel: 'Delete', variant: 'danger' });
    if (ok) remove.mutate();
  }

  if (letter.isPending) {
    return (
      <ScreenFrame title="Letter">
        <Skeleton height={200} label="Loading letter" />
        <Skeleton height={320} />
      </ScreenFrame>
    );
  }
  if (letter.isError) {
    return (
      <ScreenFrame title="Letter">
        <ErrorBox message={letter.error.message} onRetry={() => void letter.refetch()} />
      </ScreenFrame>
    );
  }
  const l = letter.data;
  if (!l) {
    return (
      <ScreenFrame title="Letter">
        <EmptyState title="Letter not found" />
      </ScreenFrame>
    );
  }

  const u = person(l.user);
  const signer = person(l.signedBy);
  const content = letterContent(l);
  const offer = isOfferLetter(l.letterType);
  const issued = formatDate(l.createdAt);

  const share = async () => {
    setSharing(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: letterHtml(l, issued, roles.light.primary, roles.light.ink, roles.light['ink-muted']) });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: letterTitle(l.letterType) });
      } else {
        toast('Sharing is not available on this device', 'info');
      }
    } catch {
      toast('Could not create the PDF', 'danger');
    } finally {
      setSharing(false);
    }
  };

  return (
    <ScreenFrame
      title={letterTitle(l.letterType)}
      subtitle={`Issued ${issued}`}
      footer={
        <View style={{ gap: 10 }}>
          {canEdit || canDelete ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {canEdit ? (
                <View style={{ flex: 1 }}>
                  <Button label="Edit" variant="outline" singleLine onPress={() => router.push({ pathname: '/letters/edit/[id]', params: { id: l._id } })} />
                </View>
              ) : null}
              {canDelete ? (
                <View style={{ flex: 1 }}>
                  <Button label="Delete" variant="danger" singleLine busy={remove.isPending} onPress={() => void askDelete()} />
                </View>
              ) : null}
            </View>
          ) : null}
          {content ? (
            <Button
              label="Share as PDF"
              busy={sharing}
              onPress={() => void share()}
              icon={(fg) => <Icon name="share" size={18} color={fg} />}
            />
          ) : null}
        </View>
      }
    >
      <Card>
        <DetailRow label="Employee Name" value={`${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim() || '—'} />
        <DetailRow label="Employee ID" value={u?.userCode || '—'} />
        <DetailRow label="Designation" value={named(u?.designation) || '—'} />
        <DetailRow label="Joined Date" value={formatDate(u?.joinedDate)} />
        {offer ? <DetailRow label="Monthly Salary" value={formatRupees(letterSalary(l))} strong /> : null}
        {isRelievingLetter(l.letterType) ? <DetailRow label="Relieved Date" value={formatDate(l.relievedDate)} /> : null}
        <DetailRow label="Signed By" value={signer ? `${signer.firstName ?? ''} ${signer.lastName ?? ''}`.trim() : '—'} />
      </Card>

      {content ? (
        <View style={{ gap: 8 }}>
          <Overline>Letter</Overline>
          <Card style={{ gap: 14 }}>
            <View style={{ borderBottomWidth: 3, borderBottomColor: c.primary, paddingBottom: 10 }}>
              <Text style={[type.item, { color: c.ink }]}>{LETTERHEAD.name}</Text>
              <Text style={[type.caption, { color: c['ink-muted'], fontStyle: 'italic' }]}>{LETTERHEAD.tagline}</Text>
            </View>
            <View style={{ gap: 2 }}>
              {content.info.map((i) => (
                <Text key={i.label} style={[type.meta, { color: c['ink-2'] }]}>
                  {i.label} <Text style={{ color: c.ink }}>{i.value || '-'}</Text>
                </Text>
              ))}
            </View>
            <Text style={[type.section, { color: c.ink }]}>{content.heading.trim()}</Text>
            {content.paragraphs.map((p, i) => (
              <Text key={i} selectable style={[type.body, { color: c.ink }]}>
                {runs(p).map((r, j) => (
                  <Text key={j} style={r.bold ? type.item : undefined}>
                    {r.text}
                  </Text>
                ))}
              </Text>
            ))}
            <View style={{ alignItems: 'flex-end', gap: 4, paddingTop: 8 }}>
              <Text style={[type.item, { color: c.ink }]}>For Windzard Technologies Private Limited</Text>
              <Text style={[type.meta, { color: c['ink-2'] }]}>{content.signer || '—'}</Text>
            </View>
          </Card>
        </View>
      ) : (
        <EmptyState title="Preview not available">This letter type has no printable layout on the phone.</EmptyState>
      )}
    </ScreenFrame>
  );
}
