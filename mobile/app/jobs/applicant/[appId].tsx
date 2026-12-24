import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, View } from 'react-native';
import { deleteApplicant, getApplicant, getJob, jobApplicationStatuses, jobKeys, setApplicantStatus } from '../../../src/api/jobs';
import { Icon } from '../../../src/components/icon';
import { ScreenFrame } from '../../../src/components/screen-frame';
import { DetailRow, SectionTitle } from '../../../src/components/ui';
import { applicantTone } from '../../../src/jobs/parts';
import { canAny } from '../../../src/lib/can';
import { formatDateTime } from '../../../src/lib/format';
import { useAccess } from '../../../src/lib/session';
import { idOf, isRealFile, openFile } from '../../../src/sales/common';
import { Badge, Button, Card, EmptyState, ErrorBox, Skeleton, useConfirm, useToast } from '../../../src/ui/components';
import { NoteBlock, Tiles } from '../../../src/ui/request-parts';

// One applicant — the web's application dialog: the candidate in full, their resume (signed
// through /api/files/sign, as the web's file preview), and the status control (RC-CAN:edit).

export default function ApplicantScreen() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const access = useAccess();
  const { appId = '' } = useLocalSearchParams<{ appId: string }>();
  const q = useQuery({ queryKey: jobKeys.applicant(appId), queryFn: () => getApplicant(appId) });
  const jobId = idOf(q.data?.job);
  const job = useQuery({ queryKey: jobKeys.one(jobId), queryFn: () => getJob(jobId), enabled: Boolean(jobId) });

  const canEdit = canAny(access, ['RC-CAN:edit']);
  const canDelete = canAny(access, ['RC-CAN:delete']);

  const change = useMutation({
    mutationFn: (status: string) => setApplicantStatus(appId, status),
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: jobKeys.all });
      toast(message ?? 'Application updated successfully');
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });
  const remove = useMutation({
    mutationFn: () => deleteApplicant(appId),
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: jobKeys.all });
      toast(message ?? 'Application deleted successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  if (q.isPending) {
    return (
      <ScreenFrame title="Applicant">
        <Skeleton height={240} label="Loading applicant" />
      </ScreenFrame>
    );
  }
  if (q.isError) {
    return (
      <ScreenFrame title="Applicant">
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      </ScreenFrame>
    );
  }
  const a = q.data;
  if (!a) {
    return (
      <ScreenFrame title="Applicant">
        <EmptyState title="Applicant not found">It may have been deleted.</EmptyState>
      </ScreenFrame>
    );
  }

  const statuses = jobApplicationStatuses(job.data);
  const current = a.status || statuses[0] || 'Applied';
  const role = typeof a.job === 'object' ? a.job?.role : job.data?.role;

  const askDelete = async () => {
    const ok = await confirm({ title: 'Delete this application?', body: 'This cannot be undone.', confirmLabel: 'Delete', variant: 'danger' });
    if (ok) remove.mutate();
  };

  return (
    <ScreenFrame
      title={a.fullName || 'Applicant'}
      subtitle={role ? `Applied for ${role}` : undefined}
      footer={
        isRealFile(a.resume) ? (
          <Button
            label="View / Download resume"
            onPress={() => void openFile(a.resume as string).catch((e: Error) => toast(e.message, 'danger'))}
            icon={(fg) => <Icon name="download" size={18} color={fg} />}
          />
        ) : undefined
      }
    >
      <Card>
        <DetailRow label="Status" value={<Badge tone={applicantTone(current)}>{current}</Badge>} />
        <DetailRow label="Phone" value={a.phone || 'Nil'} />
        <DetailRow label="Email" value={a.email || 'Nil'} />
        <DetailRow label="Qualification" value={a.qualification || 'Nil'} />
        <DetailRow label="Experience" value={a.experience || 'Nil'} />
        <DetailRow label="Location" value={a.location || 'Nil'} />
        <DetailRow label="Applied" value={a.createdAt ? formatDateTime(a.createdAt) : 'Nil'} />
      </Card>
      {a.phone ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label="Call" variant="outline" onPress={() => void Linking.openURL(`tel:${a.phone}`)} icon={(fg) => <Icon name="phone" size={18} color={fg} />} />
          </View>
          {a.email ? (
            <View style={{ flex: 1 }}>
              <Button label="Email" variant="outline" onPress={() => void Linking.openURL(`mailto:${a.email}`)} icon={(fg) => <Icon name="mail" size={18} color={fg} />} />
            </View>
          ) : null}
        </View>
      ) : null}

      <NoteBlock label="Skills" text={a.skills} />
      <NoteBlock label="Additional Details" text={a.additionalDetails} />
      {!isRealFile(a.resume) ? <NoteBlock label="Resume" text="No resume was attached." /> : null}

      {canEdit ? (
        <>
          <SectionTitle>Change status</SectionTitle>
          <Card>
            <Tiles
              label="Status"
              options={statuses.map((x) => ({ id: x, label: x }))}
              value={current}
              onChange={(next) => {
                if (next !== current && !change.isPending) change.mutate(next);
              }}
            />
          </Card>
        </>
      ) : null}

      {canDelete ? <Button label="Delete application" variant="danger" busy={remove.isPending} onPress={() => void askDelete()} /> : null}
    </ScreenFrame>
  );
}
