import { AiSection } from "@/components/ai-section";
import { ContactSection } from "@/components/contact-section";
import { Flight } from "@/components/flight";
import { GithubActivity } from "@/components/github-activity";
import { Hero } from "@/components/hero";
import { ProjectsSection } from "@/components/projects-section";
import { SkillsSection } from "@/components/skills-section";
import { Skyline } from "@/components/skyline/skyline";
import { VelocityMarquee } from "@/components/velocity-marquee";
import { getGitHubActivity } from "@/lib/github/fetch";
import { getLiveProjects } from "@/lib/live";
import { SITE, siteUrl } from "@/lib/site-config";
import { RESULTS } from "@/lib/skills";

/** The one ISR surface: refresh the GitHub data and project numbers daily. */
export const revalidate = 86400;

export default async function Home() {
  const [activity, live] = await Promise.all([getGitHubActivity(), getLiveProjects()]);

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
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
      />
      {/* One scene: the city, the flight through it, and the calendar it
          lands on (app/globals.css .world). */}
      <div className="world">
        <Skyline days={activity.data.days} />
        <Hero days={activity.data.days} />
        <Flight total={activity.data.totalLastYear} />
        <GithubActivity activity={activity} />
      </div>
      <ProjectsSection projects={live.projects} contributionsLive={live.contributionsLive} />
      <VelocityMarquee items={RESULTS} />
      <AiSection total={activity.data.totalLastYear} />
      <SkillsSection />
      <ContactSection days={activity.data.days} />
    </main>
  );
}
