import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Print from 'expo-print';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { deleteInternship, getInternship, internshipKeys, letterTitle } from '../../src/api/internships';
import { Icon } from '../../src/components/icon';
import { ScreenFrame } from '../../src/components/screen-frame';
import { DetailRow, Overline } from '../../src/components/ui';
import { canAny } from '../../src/lib/can';
import { formatDate } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { internshipHtml, internshipLetter } from '../../src/internships/letter';
import { LETTERHEAD, runs } from '../../src/letters/letter-content';
import { nameOf, personName } from '../../src/sales/common';
import { useColors } from '../../src/theme/theme';
import { roles } from '../../src/theme/tokens';
import { type } from '../../src/theme/type';
import { Button, Card, EmptyState, ErrorBox, Skeleton, useConfirm, useToast } from '../../src/ui/components';
import { NoteBlock } from '../../src/ui/request-parts';

// One internship letter — the web's internship view: the record, the letter as the web prints it
// (default template wording) and "Share as PDF" (expo-print → expo-sharing).

export default function InternshipScreen() {
  const c = useColors();
  const toast = useToast();
  const router = useRouter();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const access = useAccess();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const record = useQuery({ queryKey: internshipKeys.one(id), queryFn: () => getInternship(id), enabled: Boolean(id) });
  const [sharing, setSharing] = useState(false);
  const canEdit = canAny(access, ['LT-ISS:edit']);
  const canDelete = canAny(access, ['LT-ISS:delete']);

  const remove = useMutation({
    mutationFn: () => deleteInternship(id),
    onSuccess: (message) => {
      toast(message ?? 'Internship deleted successfully');
      void qc.invalidateQueries({ queryKey: internshipKeys.all });
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });
  async function askDelete() {
    const ok = await confirm({ title: 'Delete this internship?', body: 'This cannot be undone.', confirmLabel: 'Delete', variant: 'danger' });
    if (ok) remove.mutate();
  }

  if (record.isPending) {
    return (
      <ScreenFrame title="Internship Letter">
        <Skeleton height={200} label="Loading internship" />
        <Skeleton height={320} />
      </ScreenFrame>
    );
  }
  if (record.isError) {
    return (
      <ScreenFrame title="Internship Letter">
        <ErrorBox message={record.error.message} onRetry={() => void record.refetch()} />
      </ScreenFrame>
    );
  }
  const r = record.data;
  if (!r) {
    return (
      <ScreenFrame title="Internship Letter">
        <EmptyState title="Internship not found" />
      </ScreenFrame>
    );
  }

  const u = r.user;
  const title = letterTitle(r.internshipLetterType);
  const letter = internshipLetter(r);

  const share = async () => {
    setSharing(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: internshipHtml(r, roles.light.primary, roles.light.ink, roles.light['ink-muted']) });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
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
      title={title}
      subtitle={r.createdAt ? `Issued ${formatDate(r.createdAt)}` : undefined}
      footer={
        <View style={{ gap: 10 }}>
          {canEdit || canDelete ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {canEdit ? (
                <View style={{ flex: 1 }}>
                  <Button label="Edit" variant="outline" onPress={() => router.push({ pathname: '/internships/new', params: { id: r._id } })} />
                </View>
              ) : null}
              {canDelete ? (
                <View style={{ flex: 1 }}>
                  <Button label="Delete" variant="danger" busy={remove.isPending} onPress={() => void askDelete()} />
                </View>
              ) : null}
            </View>
          ) : null}
          <Button label="Share as PDF" busy={sharing} onPress={() => void share()} icon={(fg) => <Icon name="share" size={18} color={fg} />} />
        </View>
      }
    >
      <Card>
        <DetailRow label="Name" value={`${u?.titles ? `${u.titles}. ` : ''}${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim() || '—'} />
        <DetailRow label="Email" value={u?.email || '—'} />
        <DetailRow label="Mobile" value={u?.mobileNumber || '—'} />
        <DetailRow label="Joined Date" value={formatDate(u?.joinedDate)} />
        <DetailRow label="Working For" value={r.workingFor && r.workingFor !== 'null' ? r.workingFor : '—'} />
        <DetailRow label="Department" value={nameOf(r.department) || '—'} />
        <DetailRow label="Institution name" value={r.institutionName || '—'} />
        <DetailRow label="Register Number" value={r.registerNumber || '—'} />
        <DetailRow label="Monthly Stipend" value={r.stipend ? `Rs.${r.stipend}` : '—'} />
        <DetailRow label="Letter type" value={title} />
        {r.completionDate ? <DetailRow label="Completion Date" value={formatDate(r.completionDate)} /> : null}
        <DetailRow label="Signed By" value={(r.signedBy && personName(r.signedBy)) || '—'} />
      </Card>
      {r.remarks?.trim() ? <NoteBlock label="Remarks" text={r.remarks} /> : null}

      <View style={{ gap: 8 }}>
        <Overline>Letter</Overline>
        <Card style={{ gap: 14 }}>
          <View style={{ borderBottomWidth: 3, borderBottomColor: c.primary, paddingBottom: 10 }}>
            <Text style={[type.item, { color: c.ink }]}>{LETTERHEAD.name}</Text>
            <Text style={[type.caption, { color: c['ink-muted'], fontStyle: 'italic' }]}>{LETTERHEAD.tagline}</Text>
          </View>
          <Text style={[type.meta, { color: c['ink-2'], textAlign: 'right' }]}>
            {letter.place}
            {'\n'}
            {letter.date}
          </Text>
          <Text style={[type.section, { color: c.ink }]}>{letter.title}</Text>
          {letter.paragraphs.map((p, i) => (
            <Text key={i} selectable style={[type.body, { color: c.ink }]}>
              {runs(p).map((x, j) => (
                <Text key={j} style={x.bold ? type.item : undefined}>
                  {x.text}
                </Text>
              ))}
            </Text>
          ))}
          <View style={{ gap: 2, paddingTop: 8 }}>
            <Text style={[type.item, { color: c.ink }]}>{letter.signer || '—'}</Text>
            <Text style={[type.meta, { color: c['ink-2'] }]}>Authorised Signatory</Text>
          </View>
        </Card>
      </View>
    </ScreenFrame>
  );
}
