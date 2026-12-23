import Link from "next/link";

import { EmptyPlot } from "@/components/empty-plot";
import { SiteFooter } from "@/components/site-footer";
import { getGitHubActivity } from "@/lib/github/fetch";

export default async function NotFound() {
  const { data } = await getGitHubActivity();
  return (
    <>
      <main id="main" className="message-page lost">
        <EmptyPlot days={data.days} />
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
