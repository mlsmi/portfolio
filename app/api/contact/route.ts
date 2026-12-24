import { validate } from "@/lib/contact/validate";
import { rateLimited } from "@/lib/rate-limit";

export const runtime = "nodejs";

type Body = {
  name?: unknown;
  email?: unknown;
  message?: unknown;
  /** Honeypot. Humans never see it; bots fill it. */
  company?: unknown;
};

type Outcome = { status: number; body: Record<string, unknown> };

/** The form as posted by a browser without JS, or JSON from the script. */
async function read(request: Request): Promise<{ body: Body; plain: boolean } | null> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("form")) return { body: Object.fromEntries(await request.formData()) as Body, plain: true };
    const body: unknown = await request.json();
    return body && typeof body === "object" ? { body: body as Body, plain: false } : null;
  } catch {
    return null;
  }
}

async function deliver(request: Request, body: Body): Promise<Outcome> {
  // Honeypot: answer exactly like a success so bots learn nothing.
  // (The honest-failure rule below is for humans; this path is for bots.)
  if (typeof body.company === "string" && body.company.trim() !== "") return { status: 200, body: { ok: true } };

  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (rateLimited(ip)) return { status: 429, body: { error: "rate_limited" } };

  const { values, errors } = validate(body);
  if (!values) return { status: 400, body: { error: "invalid", errors } };

  // Env gate: without delivery configured, fail honestly. Never fake success.
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) return { status: 503, body: { error: "contact_unavailable" } };

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL ?? "Portfolio <onboarding@resend.dev>",
      to: [to],
      reply_to: values.email,
      subject: `Portfolio contact from ${values.name}`,
      text: `From: ${values.name} <${values.email}>\n\n${values.message}`,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);

  return res?.ok ? { status: 200, body: { ok: true } } : { status: 502, body: { error: "send_failed" } };
}

/** Where a browser without JS lands: /contact/<outcome> (app/contact/[outcome]/page.tsx). */
const PAGES: Record<number, string> = { 200: "sent", 400: "check", 429: "wait" };

export async function POST(request: Request) {
  const input = await read(request);
  if (!input) return Response.json({ error: "bad_request" }, { status: 400 });
  const { status, body } = await deliver(request, input.body);
  if (!input.plain) return Response.json(body, { status });
  return new Response(null, { status: 303, headers: { location: `/contact/${PAGES[status] ?? "unavailable"}` } });
}
