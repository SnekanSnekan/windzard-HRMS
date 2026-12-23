import {
  isOfferLetter,
  isRelievingLetter,
  letterSalary,
  named,
  person,
  type EmployeeLetter,
} from '../api/letters';

// The offer and relieving letters' wording, from the web's DEFAULT_TEMPLATES
// (src/features/letters/template.ts) and LETTERHEAD, with the same placeholder values as
// employeeTemplateValues(). Copy is the web's, verbatim (including its known copy issues, web
// ledger #39). A template an admin rewords in the web is not fetched yet: these are the defaults.

export const LETTERHEAD = {
  name: 'WINDZARD TECHNOLOGIES PRIVATE LIMITED',
  tagline: '“The Art of Software Development”',
  address: 'No 7, 3rd Floor Meddavakkam Tank Road, Kelly’s, Chennai – 600 010',
  phone: '+91 9150656757',
  email: 'admin@windzardtechnologies.com',
  website: 'windzardtechnologies.com',
  note: 'This is computer generated receipt and does not require physical signature.',
  city: 'Chennai, Tamilnadu',
} as const;

const OFFER = {
  title: 'Subject: {{letterType}} Letter',
  body: [
    'Dear ** {{firstName}} {{lastName}},**',
    'We are pleased to offer you the position of **{{designation}}** at Windzard Technologies Private Limited,**{{location}}**, we believe your skills and experience are suitable to work in our organization',
    '1. Your commencement of employment will be effective with windzard technologies private limited from **{{joinedDate}} **',
    'Your monthly salary will be **Rs.₹{{salary}}/- per month**, you will receive a variable amount of incentives based on your performance. After the completion of the probationary period, you will be eligible for the leave as per the companies’ policies',
    '2. The working days will be started from **Monday to Friday and monthly two Saturday as a holiday**. The working hours would be **10 am to 7 pm total of 9 hours including 45 minutes of break.**',
    '3. The certificates and the documents produced by you will be **subjected to verifications **and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.',
    '4. The certificates and the documents produced by you will be subjected to verifications and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.',
    'We welcome you and we are confident that you will contribute in building Windzard Technologies Private Limited into a world-class organization.\n** Best Wishes,**',
  ],
};

const RELIEVING = {
  title: 'To Whomsoever It May Concern ',
  body: [
    'This is Certify that **{{title}}.{{firstName}} {{lastName}}** was designated as " **{{designation}}** " with Windzard Ecommerce Private Limited ** {{joinedDate}} Till {{relievedDate}} **',
    'We thank you for your services to this company and wish you the best of luck in all your future endeavors',
    ' **Best Wishes,** ',
  ],
};

/** yyyy-mm-dd on the IST calendar, "-" when missing (the web's ymd()). */
function ymd(value: string | null | undefined): string {
  if (!value) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

export function letterValues(l: EmployeeLetter): Record<string, string> {
  const u = person(l.user);
  const kind = isOfferLetter(l.letterType) ? 'Offer' : isRelievingLetter(l.letterType) ? 'Relieving' : '';
  return {
    title: u?.titles ?? '',
    firstName: u?.firstName ?? '',
    lastName: u?.lastName ?? '',
    employeeId: u?.userCode ?? '',
    designation: named(u?.designation),
    location: named(u?.workLocation),
    letterType: kind,
    joinedDate: ymd(u?.joinedDate),
    relievedDate: ymd(l.relievedDate),
    salary: String(letterSalary(l)),
  };
}

const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => values[k] ?? '');

/** A paragraph as runs of plain and **bold** text. */
export type Run = { text: string; bold: boolean };
export const runs = (paragraph: string): Run[] =>
  paragraph
    .split('**')
    .map((text, i) => ({ text, bold: i % 2 === 1 }))
    .filter((r) => r.text !== '');

export type LetterContent = {
  heading: string;
  paragraphs: string[];
  info: { label: string; value: string }[];
  signer: string;
};

export function letterContent(l: EmployeeLetter): LetterContent | null {
  const template = isOfferLetter(l.letterType) ? OFFER : isRelievingLetter(l.letterType) ? RELIEVING : null;
  if (!template) return null;
  const v = letterValues(l);
  const signer = person(l.signedBy);
  const info = isOfferLetter(l.letterType)
    ? [
        { label: 'Employee Id: ', value: v.employeeId ?? '' },
        { label: 'Employee Name:', value: `${v.firstName ?? ''} ${v.lastName ?? ''}`.trim() },
        { label: 'Designation:', value: v.designation ?? '' },
      ]
    : [
        { label: 'Employee ID: ', value: v.employeeId ?? '' },
        { label: 'Employee Name:', value: v.firstName ?? '' },
      ];
  return {
    heading: fill(template.title, v),
    paragraphs: template.body.map((p) => fill(p, v)),
    info,
    signer: signer ? `${signer.firstName ?? ''} ${signer.lastName ?? ''}`.trim() : '',
  };
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const htmlRuns = (p: string) =>
  runs(p)
    .map((r) => (r.bold ? `<b>${esc(r.text)}</b>` : esc(r.text)))
    .join('')
    .replace(/\n/g, '<br/>');

/** The letter as a printable A4 page, in the HRMS colours (brand red rule, ink text). */
export function letterHtml(l: EmployeeLetter, issuedOn: string, brand: string, ink: string, muted: string): string {
  const c = letterContent(l);
  if (!c) return '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet"/>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: Poppins, -apple-system, Roboto, sans-serif; color: ${ink}; font-size: 12.5px; line-height: 1.65; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid ${brand}; padding-bottom: 10px; }
  .name { font-size: 17px; font-weight: 700; letter-spacing: .3px; }
  .tag { color: ${muted}; font-style: italic; font-size: 11px; }
  .contact { text-align: right; color: ${muted}; font-size: 10.5px; line-height: 1.5; }
  .meta { display: flex; justify-content: space-between; margin: 22px 0 10px; }
  .info p { margin: 0; } .info b { display: inline-block; min-width: 118px; }
  h4 { font-size: 15px; margin: 18px 0 8px; }
  p { margin: 0 0 12px; }
  .sign { margin-top: 36px; text-align: right; }
  .foot { margin-top: 40px; border-top: 1px solid #dbdfea; padding-top: 8px; color: ${muted}; font-size: 10px; text-align: center; }
</style></head><body>
  <div class="head">
    <div><div class="name">${esc(LETTERHEAD.name)}</div><div class="tag">${esc(LETTERHEAD.tagline)}</div></div>
    <div class="contact">${esc(LETTERHEAD.address)}<br/>${esc(LETTERHEAD.phone)} · ${esc(LETTERHEAD.email)}</div>
  </div>
  <div class="meta">
    <div class="info">${c.info.map((i) => `<p><b>${esc(i.label)}</b> ${esc(i.value || '-')}</p>`).join('')}</div>
    <div>${esc(LETTERHEAD.city)}<br/>${esc(issuedOn)}</div>
  </div>
  <h4>${esc(c.heading)}</h4>
  ${c.paragraphs.map((p) => `<p>${htmlRuns(p)}</p>`).join('\n  ')}
  <div class="sign"><b>For Windzard Technologies Private Limited</b><br/><br/><b>${esc(c.signer)}</b></div>
  <div class="foot">${esc(LETTERHEAD.website)} · ${esc(LETTERHEAD.note)}</div>
</body></html>`;
}
