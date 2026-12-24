import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SITE } from "@/lib/site-config";

/** What a browser without JS sees after sending the form (app/api/contact/route.ts). */
const OUTCOMES: Record<string, { title: string; text: string; links?: true }> = {
  sent: { title: "Message received", text: "Thank you for writing. I read everything and reply to real inquiries, usually within a day." },
  check: {
    title: "Something is missing",
    text: "The message needs your name, a valid email so I can reply, and at least ten characters. Go back and your text will still be there.",
  },
  wait: { title: "One moment", text: "That was many messages in a short time. Wait a few minutes and send it again." },
  unavailable: { title: "That did not go through", text: "The form could not deliver your message, and I would rather say so than pretend. Please reach me here:", links: true },
};

export const dynamicParams = false;
export const metadata: Metadata = { title: `Contact | ${SITE.name}`, robots: { index: false } };

export function generateStaticParams() {
  return Object.keys(OUTCOMES).map((outcome) => ({ outcome }));
}

export default async function ContactOutcome({ params }: { params: Promise<{ outcome: string }> }) {
  const found = OUTCOMES[(await params).outcome];
  if (!found) notFound();
  return (
    <>
      <main id="main" className="message-page wrap">
        <h1 className="display">{found.title}</h1>
        <p>{found.text}</p>
        {found.links ? (
          <p>
            <a href={SITE.linkedinUrl} className="link">
              LinkedIn
            </a>{" "}
            or{" "}
            <a href={SITE.githubUrl} className="link">
              GitHub
            </a>
          </p>
        ) : null}
        <Link href="/#contact" className="button">
          Back to the page
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
