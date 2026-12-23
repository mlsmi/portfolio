/**
 * The contact form's rules, shared by the form (components/contact-form.tsx)
 * and the route that has the last word (app/api/contact/route.ts).
 */
export type Field = "name" | "email" | "message";
export type FieldErrors = Partial<Record<Field, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const LIMITS: Record<Field, number> = { name: 100, email: 200, message: 5000 };

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed.length > max ? null : trimmed;
}

export function validate(input: Partial<Record<Field, unknown>>): {
  values: Record<Field, string> | null;
  errors: FieldErrors;
} {
  const name = text(input.name, LIMITS.name);
  const email = text(input.email, LIMITS.email);
  const message = text(input.message, LIMITS.message);
  const errors: FieldErrors = {};
  if (!name) errors.name = "Add your name.";
  if (!email || !EMAIL_RE.test(email)) errors.email = "Add a valid email so I can reply.";
  if (!message || message.length < 10) errors.message = "Say a little more, at least 10 characters.";
  if (!name || !email || !message || Object.keys(errors).length > 0) return { values: null, errors };
  return { values: { name, email, message }, errors };
}
