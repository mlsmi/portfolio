import assert from "node:assert/strict";
import { test } from "node:test";

import { POST } from "@/app/api/contact/route";

import { validate } from "./validate";

const GOOD = { name: "Ada", email: "ada@example.com", message: "We need someone to own our search." };

function post(body: BodyInit, headers: Record<string, string>, ip: string) {
  return POST(new Request("http://localhost/api/contact", { method: "POST", body, headers: { ...headers, "x-forwarded-for": ip } }));
}
const json = (body: unknown, ip: string) => post(JSON.stringify(body), { "content-type": "application/json" }, ip);
const form = (body: Record<string, string>, ip: string) =>
  post(new URLSearchParams(body), { "content-type": "application/x-www-form-urlencoded" }, ip);

test("validate trims and passes a complete message", () => {
  assert.deepEqual(validate({ ...GOOD, name: "  Ada " }), { values: GOOD, errors: {} });
});

test("validate names every field that needs something", () => {
  const { values, errors } = validate({ name: " ", email: "ada@", message: "Hi" });
  assert.equal(values, null);
  assert.deepEqual(Object.keys(errors), ["name", "email", "message"]);
  assert.ok(validate({ ...GOOD, message: "x".repeat(5001) }).errors.message);
});

test("the route answers 400 with the fields, 503 without delivery, and never pretends", async () => {
  delete process.env.RESEND_API_KEY;
  delete process.env.CONTACT_TO_EMAIL;
  const bad = await json({ ...GOOD, email: "nope" }, "10.0.0.1");
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(((await bad.json()) as { errors: object }).errors), ["email"]);
  const off = await json(GOOD, "10.0.0.2");
  assert.equal(off.status, 503);
  assert.equal(((await off.json()) as { ok?: boolean }).ok, undefined);
  assert.equal((await post("not json", { "content-type": "application/json" }, "10.0.0.3")).status, 400);
});

test("a plain form post is sent on to a page that says what happened", async () => {
  delete process.env.RESEND_API_KEY;
  const where = async (body: Record<string, string>, ip: string) => {
    const res = await form(body, ip);
    assert.equal(res.status, 303);
    return res.headers.get("location");
  };
  assert.equal(await where({ ...GOOD, message: "Hi" }, "10.0.1.1"), "/contact/check");
  assert.equal(await where(GOOD, "10.0.1.2"), "/contact/unavailable");
  // The honeypot looks like a success to whoever filled it in.
  assert.equal(await where({ ...GOOD, company: "Bots Ltd" }, "10.0.1.3"), "/contact/sent");
});
