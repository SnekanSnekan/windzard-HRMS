import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Share, View } from 'react-native';
import { applyUrl, deadlinePassed, deleteJob, getJob, jobApplicationStatuses, jobKeys, listApplicants } from '../../../src/api/jobs';
import { Icon } from '../../../src/components/icon';
import { ScreenFrame } from '../../../src/components/screen-frame';
import { DetailRow, SectionTitle } from '../../../src/components/ui';
import { deadlineText, jobStatusLabel, jobStatusTone } from '../../../src/jobs/parts';
import { canAny } from '../../../src/lib/can';
import { useAccess } from '../../../src/lib/session';
import { nameOf } from '../../../src/sales/common';
import { useColors } from '../../../src/theme/theme';
import { Badge, Button, Card, EmptyState, ErrorBox, ListItem, Skeleton, useConfirm, useToast } from '../../../src/ui/components';
import { NoteBlock } from '../../../src/ui/request-parts';

// One job posting: its details, the public application link to share (the web's /apply page),
// the applicants (RC-CAN:view), and Edit / Delete for RC-JOB.

export default function JobScreen() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const access = useAccess();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const q = useQuery({ queryKey: jobKeys.one(id), queryFn: () => getJob(id) });
  const canSeeApplicants = canAny(access, ['RC-CAN:view']);
  // the item GET carries no applicationCount (only the list adds it), so the count is asked for
  const count = useQuery({
    queryKey: jobKeys.applicants(id, '', ''),
    queryFn: () => listApplicants(id, '', '', 1),
    enabled: canSeeApplicants,
  });

  const remove = useMutation({
    mutationFn: () => deleteJob(id),
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: jobKeys.all });
      toast(message ?? 'Job deleted successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  if (q.isPending) {
    return (
      <ScreenFrame title="Job">
        <Skeleton height={220} label="Loading job" />
      </ScreenFrame>
    );
  }
  if (q.isError) {
    return (
      <ScreenFrame title="Job">
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      </ScreenFrame>
    );
  }
  const j = q.data;
  if (!j) {
    return (
      <ScreenFrame title="Job">
        <EmptyState title="Job not found">It may have been deleted.</EmptyState>
      </ScreenFrame>
    );
  }

  const canEdit = canAny(access, ['RC-JOB:edit']);
  const canDelete = canAny(access, ['RC-JOB:delete']);
  const applicants = count.data?.total;
  const link = j.publicId ? applyUrl(j.publicId) : '';
  const closed = j.status === 'closed' || deadlinePassed(j.deadline);

  const share = async () => {
    if (!link) return;
    try {
      await Share.share({ message: `${j.role ?? 'Job opening'} at Windzard — apply here: ${link}`, url: link });
    } catch {
      toast('Could not open the share sheet', 'danger');
    }
  };

  const askDelete = async () => {
    const ok = await confirm({
      title: 'Delete this job?',
      body: 'Its application link stops working. This cannot be undone.',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (ok) remove.mutate();
  };

  return (
    <ScreenFrame
      title={j.role || 'Job'}
      subtitle={nameOf(j.department) || undefined}
      footer={
        canEdit || canDelete ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {canDelete ? (
              <View style={{ flex: 1 }}>
                <Button label="Delete" variant="outline" busy={remove.isPending} onPress={() => void askDelete()} />
              </View>
            ) : null}
            {canEdit ? (
              <View style={{ flex: 1 }}>
                <Button label="Edit Job" onPress={() => router.push({ pathname: '/jobs/new', params: { id: j._id } })} />
              </View>
            ) : null}
          </View>
        ) : undefined
      }
    >
      <Card>
        <DetailRow label="Status" value={<Badge tone={jobStatusTone(j.status)}>{jobStatusLabel(j.status)}</Badge>} />
        <DetailRow label="Department" value={nameOf(j.department) || 'Nil'} />
        <DetailRow label="Employment Type" value={j.employmentType || 'Nil'} />
        <DetailRow label="Experience" value={j.experience || 'Nil'} />
        <DetailRow label="Location" value={j.location || 'Nil'} />
        <DetailRow label="Application Deadline" value={deadlineText(j.deadline)} />
      </Card>

      {link ? (
        <Card>
          <ListItem
            title="Application link"
            subtitle={closed ? 'Closed — the link no longer accepts applications' : link}
            left={<Icon name="link" size={20} color={c['ink-muted']} />}
          />
          <Button label="Share link" variant="outline" disabled={!link} onPress={() => void share()} icon={(fg) => <Icon name="share" size={18} color={fg} />} />
        </Card>
      ) : null}

      {canSeeApplicants ? (
        <>
          <SectionTitle>Applicants</SectionTitle>
          <ListItem
            title={applicants === undefined ? 'Applicants' : `${applicants} applicant${applicants === 1 ? '' : 's'}`}
            subtitle={jobApplicationStatuses(j).join(' · ')}
            right={<Icon name="chevron" size={18} color={c['ink-muted']} />}
            onPress={() => router.push({ pathname: '/jobs/[id]/applicants', params: { id: j._id, role: j.role ?? '' } })}
            accessibilityLabel="Open applicants"
          />
        </>
      ) : null}

      <NoteBlock label="Job Description" text={j.description} />
      <NoteBlock label="Requirements" text={j.requirements} />
    </ScreenFrame>
  );
}
