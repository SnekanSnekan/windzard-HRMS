import type { Tone } from '../theme/theme';
import type { Job } from '../api/jobs';
import { formatDate } from '../lib/format';
import { nameOf } from '../sales/common';

// Labels and tones for the job screens, as the web shows them (src/features/jobs).

/** Applicant status → badge tone: the four originals keep the web's dot colours. */
export function applicantTone(status?: string): Tone {
  switch (status || 'Applied') {
    case 'Applied':
      return 'info';
    case 'Shortlisted':
      return 'warning';
    case 'Rejected':
      return 'danger';
    case 'Hired':
      return 'success';
    default:
      return 'brand';
  }
}

export const jobStatusLabel = (s?: string) => (s === 'closed' ? 'Closed' : 'Open');
export const jobStatusTone = (s?: string): Tone => (s === 'closed' ? 'neutral' : 'success');

/** "Technology · Full Time · Chennai" */
export const jobLine = (j: Job) => [nameOf(j.department), j.employmentType, j.location].filter(Boolean).join(' · ');

export const deadlineText = (d?: string | null) => (d ? formatDate(d) : 'No deadline');
