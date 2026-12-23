import { Fragment } from "react";

import { Comeback } from "@/components/artefacts/comeback";
import { CronLanes } from "@/components/artefacts/cron-lanes";
import { Failover } from "@/components/artefacts/failover";
import { ImportRun } from "@/components/artefacts/import-run";
import { Review } from "@/components/artefacts/review";
import { TownGrammar } from "@/components/artefacts/town-grammar";
import { Vanished } from "@/components/artefacts/vanished";
import { WorldMap } from "@/components/artefacts/world-map";
import { WorldSources } from "@/components/artefacts/world-sources";
import { Finale } from "@/components/finale";
import { GithubActivity } from "@/components/github-activity";
import { Hero } from "@/components/hero";
import { Method } from "@/components/method";
import { Overview } from "@/components/overview";
import { Ride } from "@/components/ride";
import { Run } from "@/components/run";
import { SiteFooter } from "@/components/site-footer";
import { type Mark, Skyline } from "@/components/skyline/skyline";
import { StackSection } from "@/components/stack-section";
import { type Look, Stop } from "@/components/stop";
import { COUNTRIES } from "@/lib/cases";
import { cityFlags } from "@/lib/cases/flags";
import { packDays } from "@/lib/github/calendar";
import { getGitHubActivity } from "@/lib/github/fetch";
import { getLiveProjects } from "@/lib/live";
import { PROJECTS } from "@/lib/projects";
import { SITE, siteUrl } from "@/lib/site-config";

/** The one ISR surface: refresh the GitHub data and project numbers daily. */
export const revalidate = 86400;

/** No two products next to each other are staged the same way. */
const LOOKS: Record<string, Look> = {
  marsrally: "screen",
  aiangels: "tower",
  "aiangels-admin": "wheel",
  aiwizard: "field",
  agi: "valley",
  buybitcoinsmart: "globe",
  airdropstop: "rings",
  ilusalong24: "board",
};

/** Each product's own data, drawn. */
const DRAWINGS = {
  aiangels: <Failover />,
  "aiangels-admin": <CronLanes />,
  aiwizard: <ImportRun story={PROJECTS.find((project) => project.slug === "aiwizard")?.story} />,
  agi: <WorldMap />,
  buybitcoinsmart: <WorldSources />,
  airdropstop: <Review />,
  ilusalong24: <TownGrammar />,
} as Record<string, React.ReactNode>;

/** What two of them are remembered for, drawn. */
const PROOFS = {
  buybitcoinsmart: <Vanished />,
  airdropstop: <Comeback />,
} as Record<string, React.ReactNode>;

const ADMIN = PROJECTS.find((project) => project.scale)?.scale;

/** Words the city carries itself; the sections say the same in full. */
const MARKS: Mark[] = [
  {
    at: "wheel:hub",
    figures: ADMIN && [
      [String(ADMIN.routes), "API routes"],
      [String(ADMIN.pages), "admin pages"],
      [String(ADMIN.crons), "cron pipelines"],
    ],
  },
  { at: "run:start", text: "Start" },
  { at: "run:finish", text: "Finish", wide: true },
  { at: "run:refused", strong: "0:31", text: "first failed check" },
  { at: "run:lost", strong: "219 m", text: "from the finish", wide: true },
  { at: "tower:a", strong: "Model A", text: "cut off" },
  { at: "tower:b", strong: "Model B", text: "writes" },
  { at: "tower:check", strong: "Classifier", text: "reads along", wide: true },
  { at: "tower:top", text: "A window for every companion", wide: true },
  { at: "valley:start", strong: "Mission District", text: "where everyone starts", wide: true },
  { at: "valley:bridge", text: "Golden Gate Bridge", wide: true },
  { at: "valley:alcatraz", strong: "Alcatraz", text: "two of the three bosses", wide: true },
  { at: "valley:loop", strong: "The Infinite Loop", text: "the third", wide: true },
  { at: "valley:data", text: "The Data Center", wide: true },
  { at: "valley:home", strong: "Mission District", text: "where it lives" },
  { at: "globe:country", strong: "Estonia", text: COUNTRIES.find((country) => country.name === "Estonia")?.source },
  { at: "plot:foot", strong: "Tomorrow", text: "Nothing stands here yet." },
];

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
    // in it (app/styles/scene.css). Neither .world's children nor <main>
    // may open a stacking context, or the name could not stand behind the
    // towers.
    <div className="world">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <Skyline
        days={packDays(data.days)}
        flags={cityFlags(data.days)}
        names={projects.map((project) => project.short ?? project.name)}
        marks={MARKS}
      />
      <main id="main">
        <Hero data={data} />
        <Ride data={data} />
        <GithubActivity activity={activity} />
        <Overview projects={projects} />
        {/* In an upright window all of this shares one view of the city, at its top (app/styles/strip.css). */}
        <div data-world-strip className="strip">
          {projects.map((project, i) => (
            <Fragment key={project.slug}>
              <Stop
                project={project}
                side={i % 2 === 0 ? "right" : "left"}
                look={LOOKS[project.slug] ?? "screen"}
                proof={PROOFS[project.slug]}
              >
                {DRAWINGS[project.slug]}
              </Stop>
              {project.slug === "marsrally" ? <Run /> : null}
            </Fragment>
          ))}
          <Method />
          <StackSection />
        </div>
        <Finale />
      </main>
      <SiteFooter />
    </div>
  );
}
