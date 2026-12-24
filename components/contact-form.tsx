"use client";

import { NewTab } from "@/components/arrows";
import { useRef, useState } from "react";

import { type Field, type FieldErrors, LIMITS, validate } from "@/lib/contact/validate";
import { setPlot } from "@/lib/plot";
import { SITE } from "@/lib/site-config";

type Status = "idle" | "sending" | "sent" | "error";

const FIELDS: Array<{ name: Field; label: string; type?: string; rows?: number; help?: string }> = [
  { name: "name", label: "Name", type: "text" },
  { name: "email", label: "Email", type: "email" },
  { name: "message", label: "The role or the project", rows: 4, help: "A link to the job description is enough." },
];

const FAILED = "It did not go through. Please reach me here instead:";
const NOTES: Record<number, string> = {
  429: "That was many messages in a short time. Wait a few minutes and try again.",
  503: "The form is not connected to my inbox yet. Please reach me here instead:",
};

/**
 * Without JS this is an ordinary form post, answered by a page
 * (app/contact/[outcome]). With it, the same rules run here first, focus
 * goes to the first field that needs something, and the outcome is said
 * where the form was.
 */
export function ContactForm() {
  const form = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [note, setNote] = useState<string | null>(null);

  const refuse = (found: FieldErrors) => {
    setStatus("error");
    setErrors(found);
    setNote(null);
    const first = FIELDS.find((f) => found[f.name]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first.name}"]`)?.focus();
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const checked = validate(data);
    if (!checked.values) {
      refuse(checked.errors);
      return;
    }
    setStatus("sending");
    setErrors({});
    setNote(null);
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
      // Longer than the server waits for the mail service: the answer is its own then.
      signal: AbortSignal.timeout(12000),
    }).catch(() => null);
    if (res?.ok) {
      setStatus("sent");
      setPlot({ sent: true });
      return;
    }
    if (res?.status === 400) {
      const body = (await res.json().catch(() => ({}))) as { errors?: FieldErrors };
      if (body.errors && Object.keys(body.errors).length > 0) {
        refuse(body.errors);
        return;
      }
    }
    setStatus("error");
    setNote(NOTES[res?.status ?? 0] ?? FAILED);
  }

  /** How many fields hold something that could be sent. */
  const count = () => {
    if (!form.current) return;
    const checked = validate(Object.fromEntries(new FormData(form.current)));
    const floors = checked.values ? FIELDS.length : FIELDS.length - FIELDS.filter((f) => checked.errors[f.name]).length;
    form.current.dataset.floors = String(floors);
    setPlot({ floors });
  };

  if (status === "sent") {
    return (
      <div className="form form-sent" role="status" tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}>
        <svg aria-hidden viewBox="0 0 24 24" className="send-check">
          <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </svg>
        <p className="display">Message received</p>
        <p>Thank you for writing. I read everything and reply to real inquiries, usually within a day.</p>
      </div>
    );
  }

  return (
    <form ref={form} action="/api/contact" method="post" onSubmit={onSubmit} onInput={count} noValidate className="form">
      {FIELDS.map((field) => {
        const error = errors[field.name];
        const shared = {
          id: `contact-${field.name}`,
          name: field.name,
          required: true,
          maxLength: LIMITS[field.name],
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error ? `contact-${field.name}-error` : field.help ? `contact-${field.name}-help` : undefined,
          onChange: error ? () => setErrors((found) => ({ ...found, [field.name]: undefined })) : undefined,
        };
        return (
          <div key={field.name} className="field" data-field={field.name}>
            <label htmlFor={shared.id}>{field.label}</label>
            {field.help ? (
              <p id={`contact-${field.name}-help`} className="field-help">
                {field.help}
              </p>
            ) : null}
            {field.rows ? <textarea {...shared} rows={field.rows} /> : <input {...shared} type={field.type} autoComplete={field.name} />}
            {error ? (
              <p id={`contact-${field.name}-error`} className="field-error">
                {error}
              </p>
            ) : null}
          </div>
        );
      })}
      {/* Honeypot: visually hidden, not display:none, so naive bots still fill it. */}
      <div aria-hidden className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="contact-company">Company</label>
        <input id="contact-company" name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="form-foot">
        <button type="submit" aria-disabled={status === "sending"} className="button button-solid button-large">
          {status === "sending" ? (
            <svg aria-hidden viewBox="0 0 24 24" className="send-spinner">
              <path d="M12 3a9 9 0 1 0 9 9" fill="none" stroke="currentColor" strokeWidth="2.5" />
            </svg>
          ) : null}
          {status === "sending" ? "Sending" : "Send message"}
        </button>
        {/* The city is out of sight on a phone by now, so the tower goes up here too. */}
        <span aria-hidden className="form-tower">
          {FIELDS.map((field) => (
            <i key={field.name} />
          ))}
        </span>
        <p role="status" className="form-note">
          {note ? (
            <>
              {note}{" "}
              {note.endsWith(":") ? (
                <>
                  {SITE.email ? (
                    <>
                      <a href={`mailto:${SITE.email}`} className="link">
                        {SITE.email}
                      </a>
                      ,{" "}
                    </>
                  ) : null}
                  <a href={SITE.linkedinUrl} target="_blank" rel="noopener noreferrer" className="link">
                    LinkedIn
                    <NewTab />
                  </a>{" "}
                  or{" "}
                  <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className="link">
                    GitHub
                    <NewTab />
                  </a>
                </>
              ) : null}
            </>
          ) : Object.values(errors).some(Boolean) ? (
            "Something is missing above."
          ) : (
            "I reply to real inquiries, usually within a day."
          )}
        </p>
      </div>
    </form>
  );
}
