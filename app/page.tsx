import { CronLanes } from "@/components/artefacts/cron-lanes";
import { ImportRun } from "@/components/artefacts/import-run";
import { MessagePath } from "@/components/artefacts/message-path";
import { RunTape } from "@/components/artefacts/run-tape";
import { StatusQuote, TaxSources, TownGrammar } from "@/components/artefacts/trio-parts";
import { WorldMap } from "@/components/artefacts/world-map";
import { Finale } from "@/components/finale";
import { GithubActivity } from "@/components/github-activity";
import { Hero } from "@/components/hero";
import { Method } from "@/components/method";
import { Overview } from "@/components/overview";
import { Ride } from "@/components/ride";
import { SiteFooter } from "@/components/site-footer";
import { Skyline } from "@/components/skyline/skyline";
import { StackSection } from "@/components/stack-section";
import { Stop } from "@/components/stop";
import { Trio } from "@/components/trio";
import { cityFlags } from "@/lib/cases/flags";
import { packDays } from "@/lib/github/calendar";
import { getGitHubActivity } from "@/lib/github/fetch";
import { getLiveProjects } from "@/lib/live";
import { SITE, siteUrl } from "@/lib/site-config";

/** The one ISR surface: refresh the GitHub data and project numbers daily. */
export const revalidate = 86400;

/** Each product's own data, drawn. */
const DRAWINGS = {
  marsrally: <RunTape />,
  aiangels: <MessagePath />,
  "aiangels-admin": <CronLanes />,
  aiwizard: <ImportRun />,
  agi: <WorldMap />,
  buybitcoinsmart: <TaxSources />,
  airdropstop: <StatusQuote />,
  ilusalong24: <TownGrammar />,
} as Record<string, React.ReactNode>;

export default async function Home() {
  const [activity, { projects }] = await Promise.all([getGitHubActivity(), getLiveProjects()]);
  const { data } = activity;

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: SITE.name,
    alternateName: SITE.handle,
    jobTitle: SITE.role,
    url: siteUrl(),
    sameAs: [SITE.githubUrl, SITE.linkedinUrl],
  };

  return (
    // One scene from top to bottom: the city, and everything that happens
    // in it (app/world.css). Neither .world's children nor <main> may open
    // a stacking context, or the name could not stand behind the towers.
    <div className="world">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <Skyline days={packDays(data.days)} flags={cityFlags(data.days)} />
      <main id="main">
        <Hero data={data} />
        <Ride data={data} />
        <GithubActivity activity={activity} />
        <Overview projects={projects} />
        {projects
          .filter((p) => p.lead)
          .map((project, i) => (
            <Stop key={project.slug} project={project} side={i % 2 === 0 ? "right" : "left"}>
              {DRAWINGS[project.slug]}
            </Stop>
          ))}
        <Trio projects={projects.filter((p) => !p.lead)} drawings={DRAWINGS} />
        <Method />
        <StackSection />
        <Finale />
      </main>
      <SiteFooter />
    </div>
  );
}
