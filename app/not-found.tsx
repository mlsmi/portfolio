import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <>
      <main id="main" className="message-page wrap">
        <h1 className="display">Signal lost</h1>
        <p>404: nothing is stationed at this address.</p>
        <Link href="/" className="button">
          Return to base
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
