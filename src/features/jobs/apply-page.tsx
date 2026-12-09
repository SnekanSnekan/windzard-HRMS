"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, CalendarClock, CheckCircle2, Loader2, MapPin, Paperclip, Sparkles, UploadCloud, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { http } from "@/lib/http";
import { uploadApplicationResume, fileLabel } from "@/lib/uploads";
import { Button } from "@/ui/button";
import { BrandMark } from "@/ui/brand-mark";
import { FieldShell, TextArea, TextInput } from "@/ui/form-controls";
import {
  RESUME_ACCEPT,
  RESUME_EXTENSIONS,
  RESUME_MAX_BYTES,
  jobApplicationSchema,
} from "./schemas";
import { refName, type Job } from "./lib";

/*
 * The public application form at /apply/<publicId>.
 *
 * Nobody here is signed in, so this page uses no session, no app shell and no
 * admin component — only the shared controls and the same storage upload the
 * rest of the app uses. The posting is read through the public route, which
 * answers only for an open job.
 *
 * Three fields are required, as the brief asks: name, phone and resume. The
 * resume is checked for type and size BEFORE it is uploaded, so an oversized
 * file never reaches storage, and the same rules are re-checked by the API.
 *
 * The layout follows the login screen (src/features/auth/login-layout): a
 * branded left column, the card on the right, and the logo watermark behind
 * both. A candidate meets Windzard here before they meet anyone, so this page
 * carries the brand rather than the admin chrome.
 */

type Values = {
  fullName: string;
  phone: string;
  email: string;
  qualification: string;
  experience: string;
  skills: string;
  location: string;
  additionalDetails: string;
};

const EMPTY: Values = {
  fullName: "",
  phone: "",
  email: "",
  qualification: "",
  experience: "",
  skills: "",
  location: "",
  additionalDetails: "",
};

const megabytes = (bytes: number) => `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;

function JobFacts({ job }: { job: Job }) {
  const facts = [
    job.employmentType ? { icon: Briefcase, text: job.employmentType } : null,
    job.location ? { icon: MapPin, text: job.location } : null,
    job.deadline ? { icon: CalendarClock, text: `Apply by ${formatDateTime(job.deadline)}` } : null,
  ].filter(Boolean) as Array<{ icon: typeof Briefcase; text: string }>;

  if (facts.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {facts.map(({ icon: Icon, text }) => (
        <li
          key={text}
          className="flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[12.5px] text-ink-2 ring-1 ring-line"
        >
          <Icon size={13} className="text-brand" />
          {text}
        </li>
      ))}
    </ul>
  );
}

export function ApplyPage({ publicId }: { publicId: string }) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resume, setResume] = useState<string>("");
  const [resumeName, setResumeName] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [failure, setFailure] = useState<string>("");
  const fileInput = useRef<HTMLInputElement>(null);
  // a missing or expired image is left out rather than shown broken
  const [imageFailed, setImageFailed] = useState(false);

  const {
    data: job,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["public-job", publicId],
    queryFn: async () => (await http.get<Job>(`/api/public/jobs/${publicId}`)).data,
    retry: false,
  });

  const set = (key: keyof Values) => (value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const pickResume = async (list: FileList | null) => {
    const file = Array.from(list ?? [])[0];
    if (!file) return;

    const extension = (file.name.includes(".") ? file.name.split(".").pop() : "")?.toLowerCase() ?? "";
    if (!(RESUME_EXTENSIONS as readonly string[]).includes(extension)) {
      setErrors((current) => ({ ...current, resume: "Resume must be a PDF, DOC or DOCX file" }));
      return;
    }
    if (file.size > RESUME_MAX_BYTES) {
      setErrors((current) => ({ ...current, resume: `Resume must be ${megabytes(RESUME_MAX_BYTES)} or smaller` }));
      return;
    }

    setUploading(true);
    setErrors((current) => ({ ...current, resume: "" }));
    try {
      /*
       * Goes to the job-scoped endpoint: the browser sends the posting's
       * publicId and the file, never a storage path, and the server re-checks
       * the job is open and enforces type, extension and the 5 MB ceiling.
       * In demo mode this still returns a data: URL, so the admin can read the
       * resume on another screen where a blob: URL would point at nothing.
       */
      const url = await uploadApplicationResume(file, publicId);
      setResume(url ?? "");
      setResumeName(file.name);
      setErrors((current) => {
        const next = { ...current };
        delete next.resume;
        return next;
      });
    } catch {
      setErrors((current) => ({ ...current, resume: "That file could not be uploaded. Please try again." }));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (submitting || uploading || !job?._id) return;
    setFailure("");

    const parsed = jobApplicationSchema.safeParse({ ...values, resume, job: job._id });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }

    setSubmitting(true);
    try {
      await http.post("/api/job-applications", parsed.data);
      setSubmitted(true);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Could not submit your application");
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- states before the form ---------- */

  if (isLoading) {
    return (
      <Shell>
        <Notice>
          <p className="flex items-center justify-center gap-2 text-[13px] text-muted">
            <Loader2 size={15} className="animate-spin text-brand" /> Loading this job…
          </p>
        </Notice>
      </Shell>
    );
  }

  if (isError || !job) {
    return (
      <Shell>
        <Notice>
          <h1 className="text-[22px] font-bold text-ink">This job posting is no longer available</h1>
          <p className="mt-2 text-[13px] leading-6 text-ink-2">
            The link may have expired, or the role may have been filled. Please check with whoever shared it.
          </p>
        </Notice>
      </Shell>
    );
  }

  if (submitted) {
    return (
      <Shell>
        <Notice>
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/10">
              <CheckCircle2 size={34} className="text-emerald-500" />
            </span>
            <h1 className="text-[22px] font-bold text-ink">Application submitted</h1>
            <p className="max-w-md text-[13px] leading-6 text-ink-2">
              Thank you for applying for <strong className="font-semibold text-ink">{job.role}</strong>. Our team will
              review your application and get in touch if you are shortlisted.
            </p>
          </div>
        </Notice>
      </Shell>
    );
  }

  /* ---------- the form ---------- */

  const busy = submitting || uploading;
  const department = refName(job.department);

  return (
    <Shell>
      <div className="grid w-full items-start gap-8 lg:grid-cols-[1fr_minmax(0,34rem)] lg:gap-14">
        {/* ---- left: branding and the posting ---- */}
        <section className="flex flex-col gap-7 lg:sticky lg:top-10">
          <div className="flex flex-col gap-4">
            <span className="flex w-fit items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-brand">
              <Sparkles size={13} aria-hidden="true" />
              We&rsquo;re hiring
            </span>
            <h1 className="text-[2rem] font-bold leading-[1.15] tracking-tight text-ink sm:text-[2.5rem]">
              Build Your Future
              <br />
              With <span className="text-brand">Us</span>
            </h1>
            <p className="max-w-md text-[14px] leading-6 text-ink-2">
              Join Windzard Technologies and work with a team that puts people first. Tell us about yourself — it takes
              only a minute.
            </p>
            {job.imageUrl && !imageFailed && (
              // a stored upload behind a short-lived signed link, so a plain img rather than next/image
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={job.imageUrl}
                alt={job.role ? `${job.role} at Windzard Technologies` : "Windzard Technologies"}
                onError={() => setImageFailed(true)}
                className="mt-1 max-h-80 w-full max-w-md rounded-[1.25rem] object-cover ring-1 ring-line"
              />
            )}
          </div>

          <div className="rounded-[1.5rem] bg-surface p-6 shadow-[0_20px_50px_-34px_rgb(28_28_32/0.3)] ring-1 ring-line">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Open position{department ? ` · ${department}` : ""}
            </p>
            <h2 className="mt-1.5 text-[21px] font-bold leading-tight text-ink">{job.role}</h2>

            <div className="mt-4">
              <JobFacts job={job} />
            </div>
            {job.experience && (
              <p className="mt-3 text-[13px] text-ink-2">
                <span className="font-medium text-ink">Experience:</span> {job.experience}
              </p>
            )}

            {(job.description || job.requirements) && (
              <div className="mt-5 flex flex-col gap-5 border-t border-line pt-5">
                {job.description && (
                  <div>
                    <h3 className="text-[14px] font-semibold text-ink">About this role</h3>
                    <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-6 text-ink-2">{job.description}</p>
                  </div>
                )}
                {job.requirements && (
                  <div>
                    <h3 className="text-[14px] font-semibold text-ink">Requirements</h3>
                    <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-6 text-ink-2">{job.requirements}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ---- right: the application card ---- */}
        <form
          noValidate
          className="flex flex-col gap-5 rounded-[1.75rem] bg-surface p-6 shadow-[0_28px_70px_-38px_rgb(28_28_32/0.35)] ring-1 ring-line sm:p-8"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-3 border-b border-line pb-5">
            <BrandMark
              variant="wordmark"
              alt="Windzard"
              width={160}
              height={44}
              /* self-start: a column flex parent would otherwise stretch it */
              className="h-8 w-auto self-start dark:brightness-0 dark:invert"
            />
            <div>
              <h2 className="text-[18px] font-bold text-ink">Apply for this role</h2>
              <p className="mt-1 text-[12.5px] text-muted">
                Fields marked <span className="text-brand">*</span> are required. Everything else is optional.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldShell id="fullName" label="Full Name" required error={errors.fullName}>
              <TextInput id="fullName" kind="name" value={values.fullName} onValueChange={set("fullName")} invalid={Boolean(errors.fullName)} />
            </FieldShell>
            <FieldShell id="phone" label="Phone Number" required error={errors.phone}>
              <TextInput id="phone" kind="phone" value={values.phone} onValueChange={set("phone")} invalid={Boolean(errors.phone)} />
            </FieldShell>
          </div>

          <FieldShell
            id="resume"
            label="Resume"
            required
            error={errors.resume}
            hint={`PDF, DOC or DOCX, up to ${megabytes(RESUME_MAX_BYTES)}`}
          >
            {resume ? (
              <div className="flex items-center gap-2 rounded-xl bg-well px-3 py-2.5 text-[13px] ring-1 ring-line">
                <Paperclip size={14} className="shrink-0 text-brand" />
                <span className="min-w-0 flex-1 truncate text-ink">{resumeName || fileLabel(resume, 0)}</span>
                <button
                  type="button"
                  aria-label="Remove resume"
                  onClick={() => {
                    setResume("");
                    setResumeName("");
                    if (fileInput.current) fileInput.current.value = "";
                  }}
                  className="flex size-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-brand"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <label
                htmlFor="resume"
                aria-invalid={Boolean(errors.resume) || undefined}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-subtle bg-canvas px-4 py-8 text-center text-[13px] text-ink-2 transition-colors hover:border-brand hover:bg-brand-50/50 aria-invalid:border-brand"
                )}
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-brand">
                  {uploading ? <Loader2 size={18} className="animate-spin" /> : <UploadCloud size={18} />}
                </span>
                <span className="font-medium text-ink">{uploading ? "Uploading…" : "Click to upload your resume"}</span>
                <input
                  id="resume"
                  ref={fileInput}
                  type="file"
                  accept={RESUME_ACCEPT}
                  className="sr-only"
                  onChange={(event) => {
                    void pickResume(event.target.files);
                    event.target.value = "";
                  }}
                />
              </label>
            )}
          </FieldShell>

          <div className="flex items-center gap-3 pt-1">
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-[0.08em] text-muted">Optional details</span>
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldShell id="email" label="Email" error={errors.email}>
              <TextInput id="email" kind="email" value={values.email} onValueChange={set("email")} invalid={Boolean(errors.email)} />
            </FieldShell>
            <FieldShell id="qualification" label="Qualification" error={errors.qualification}>
              <TextInput id="qualification" kind="text" value={values.qualification} onValueChange={set("qualification")} />
            </FieldShell>
            <FieldShell id="experience" label="Experience" error={errors.experience}>
              <TextInput id="experience" kind="text" value={values.experience} onValueChange={set("experience")} placeholder="2 years" />
            </FieldShell>
            <FieldShell id="location" label="Location" error={errors.location}>
              <TextInput id="location" kind="text" value={values.location} onValueChange={set("location")} />
            </FieldShell>
          </div>

          <FieldShell id="skills" label="Skills" error={errors.skills}>
            <TextArea id="skills" value={values.skills} onValueChange={set("skills")} rows={3} placeholder="React, Node.js, MongoDB" />
          </FieldShell>

          <FieldShell id="additionalDetails" label="Additional Details" error={errors.additionalDetails}>
            <TextArea id="additionalDetails" value={values.additionalDetails} onValueChange={set("additionalDetails")} rows={4} />
          </FieldShell>

          {failure && (
            <p role="alert" className="rounded-xl bg-brand-50 px-3 py-2.5 text-[13px] text-brand-600">
              {failure}
            </p>
          )}

          {/* disabled while a submit or an upload is in flight: one click, one application */}
          <Button type="submit" variant="primary" className="h-11 w-full" loading={submitting} disabled={busy}>
            Submit Application
          </Button>
        </form>
      </div>
    </Shell>
  );
}

/** A single centred card: loading, the gone-away message and the thank-you. */
function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-xl rounded-[1.75rem] bg-surface p-8 text-center shadow-[0_28px_70px_-38px_rgb(28_28_32/0.35)] ring-1 ring-line">
      <BrandMark
        variant="wordmark"
        alt="Windzard"
        width={160}
        height={44}
        className="mx-auto mb-5 h-8 w-auto dark:brightness-0 dark:invert"
      />
      {children}
    </div>
  );
}

/**
 * The page frame: no sidebar, no session — this is a public page.
 *
 * The logo appears twice by design: once in the page header, and once on the
 * card itself, which is the part a candidate actually reads. Behind both sits
 * the same watermark the auth screens use.
 */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="wz-app relative flex min-h-dvh flex-col overflow-hidden bg-canvas">
      {/* decorative only: brand wash + the logo watermark */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute inset-0 bg-[radial-gradient(45rem_30rem_at_12%_-5%,rgba(230,73,76,0.07),transparent),radial-gradient(40rem_28rem_at_92%_8%,rgba(64,64,64,0.06),transparent)]" />
        <BrandMark
          variant="wordmark"
          fallback="none"
          width={900}
          height={900}
          priority
          className="absolute left-1/2 top-1/2 h-auto w-[min(88vw,760px)] -translate-x-1/2 -translate-y-1/2 opacity-[0.06] dark:brightness-0 dark:invert"
        />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <BrandMark
          variant="wordmark"
          alt="Windzard Technologies"
          width={160}
          height={44}
          priority
          className="h-9 w-auto dark:brightness-0 dark:invert"
        />
        <p className="text-[11px] uppercase tracking-[0.08em] text-muted sm:text-xs">Careers</p>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 pb-10 pt-2 sm:px-8 lg:pb-16">
        {children}
      </div>

      <footer className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-6 text-center text-xs text-muted sm:px-8 sm:text-left">
        © {new Date().getFullYear()} Windzard Technologies Private Limited
      </footer>
    </main>
  );
}
