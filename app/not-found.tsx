import Image from "next/image";
import Link from "next/link";

import { SiteFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <>
      <main id="main" className="message-page lost">
        <Image src="/drawings/city.svg" alt="" width={1600} height={900} unoptimized loading="eager" className="empty-plot" />
        <div className="wrap">
          <h1 className="display">
            Nothing was built
            <br /> at this address
          </h1>
          <p>Error 404. The rest of the city is still standing.</p>
          <Link href="/" className="button button-solid button-large">
            Back to the city
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
