import { LETTERHEAD, runs } from '../letters/letter-content';
import { letterKind, type InternUser, type Internship } from '../api/internships';

// The internship joining / completion letter: the web's DEFAULT_TEMPLATES wording
// (src/features/letters/template.ts) with templateValues(), verbatim. A template an admin
// rewords in the web is not fetched yet: these are the defaults (as for the employee letters).

const JOINING = {
  title: 'SUB: INTERNSHIP OFFER OF APPOINTMENT',
  body: [
    'Dear {{name}} **[Roll No:  {{registerNumber}} ]** ,',
    'We are pleased to offer you the position of **{{department}}** for 3 months at **{{company}}, Chennai Branch,** we believe your skills and experience are suitable to work in our organization.',
    '1.Your commencement of employment will be effective with  **{{company}}** from **{{joinedDate}}.**',
    '2.The working days will be started from Monday to Saturday. The working hours would be Full-Time.',
    '3. Your monthly stipend will be **Rs.{{stipend}}/- per month,** you will receive a variable number of incentives based on your performance. After the completion of your target.',
    '4. The certificates and the documents produced by you will be subjected to verifications and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.',
    'We welcome you and we are confident that you will contribute in building **{{company}}** into a world-class organization.',
    '**For {{company}}**',
  ],
};

const COMPLETION = {
  title: 'SUB: INTERNSHIP COMPLETION LETTER',
  body: [
    'We are glad to inform you that **{{name}}** of from **{{institution}}**, with Register Number: **{{registerNumber}}**, has successfully completed his internship at **{{company}}** from **{{joinedDate}} to {{completionDate}}.**',
    'During his internship, he was exposed to the various activities under the **{{department}}** ,',
    'We found him extremely inquisitive and hard working. He was very much interested to learn the functions of our core division and willing to put his efforts and get into the depth of the subject to understand it better.',
    'His association with us was very fruitful and we wish him all the best in his future endeavours.',
    '**For {{company}}**',
  ],
};

/** The web's longDate: "23 December 2026", "-" when missing. */
export function longDate(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
}

const amount = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** The web's letterAmount: the typed stipend, else the user's per-month earnings added up. */
export function letterAmount(override: unknown, user: InternUser | null | undefined): string {
  const typed = String(override ?? '').trim();
  if (typed !== '') return String(amount(typed));
  return String(
    amount(user?.basicSalary) + amount(user?.hra) + amount(user?.conveyance) + amount(user?.telephoneAllowance) + amount(user?.otherAllowance) + amount(user?.stipend),
  );
}

export function templateValues(r: Internship): Record<string, string> {
  const u = r.user;
  const dept = r.department && typeof r.department === 'object' ? (r.department.name ?? '') : '';
  return {
    name: `${u?.titles ?? ''}.${u?.firstName ?? ''} ${u?.lastName ?? ''}`,
    registerNumber: r.registerNumber ?? '',
    department: dept,
    company: r.workingFor ?? '',
    institution: r.institutionName ?? '',
    joinedDate: longDate(u?.joinedDate),
    completionDate: longDate(r.completionDate),
    stipend: letterAmount(r.stipend, u),
  };
}

const fill = (text: string, values: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => values[k] ?? '');

export type InternshipLetter = { title: string; paragraphs: string[]; date: string; place: string; signer: string };

export function internshipLetter(r: Internship): InternshipLetter {
  const t = letterKind(r.internshipLetterType) === 'completion' ? COMPLETION : JOINING;
  const v = templateValues(r);
  const s = r.signedBy && typeof r.signedBy === 'object' ? r.signedBy : null;
  return {
    title: t.title,
    paragraphs: t.body.map((p) => fill(p, v)),
    date: longDate(r.createdAt),
    place: LETTERHEAD.city,
    signer: s ? `${s.firstName ?? ''} ${s.lastName ?? ''}`.trim() : '',
  };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const htmlRuns = (p: string) =>
  runs(p)
    .map((x) => (x.bold ? `<b>${esc(x.text)}</b>` : esc(x.text)))
    .join('');

/** The letter as a printable A4 page, in the same layout as the employee letters' PDF. */
export function internshipHtml(r: Internship, brand: string, ink: string, muted: string): string {
  const l = internshipLetter(r);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet"/>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: Poppins, -apple-system, Roboto, sans-serif; color: ${ink}; font-size: 12.5px; line-height: 1.65; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid ${brand}; padding-bottom: 10px; }
  .name { font-size: 17px; font-weight: 700; letter-spacing: .3px; }
  .tag { color: ${muted}; font-style: italic; font-size: 11px; }
  .contact { text-align: right; color: ${muted}; font-size: 10.5px; line-height: 1.5; }
  .meta { text-align: right; margin: 22px 0 10px; }
  h4 { font-size: 15px; margin: 18px 0 8px; }
  p { margin: 0 0 12px; }
  .sign { margin-top: 36px; }
  .foot { margin-top: 40px; border-top: 1px solid #dbdfea; padding-top: 8px; color: ${muted}; font-size: 10px; text-align: center; }
</style></head><body>
  <div class="head">
    <div><div class="name">${esc(LETTERHEAD.name)}</div><div class="tag">${esc(LETTERHEAD.tagline)}</div></div>
    <div class="contact">${esc(LETTERHEAD.address)}<br/>${esc(LETTERHEAD.phone)} · ${esc(LETTERHEAD.email)}</div>
  </div>
  <div class="meta">${esc(l.place)}<br/>${esc(l.date)}</div>
  <h4>${esc(l.title)}</h4>
  ${l.paragraphs.map((p) => `<p>${htmlRuns(p)}</p>`).join('\n  ')}
  <div class="sign"><b>${esc(l.signer)}</b><br/>Authorised Signatory</div>
  <div class="foot">${esc(LETTERHEAD.website)} · ${esc(LETTERHEAD.note)}</div>
</body></html>`;
}
