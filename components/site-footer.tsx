import { SITE } from "@/lib/site-config";

const LINK = "text-sm text-muted transition-colors hover:text-accent";

export function SiteFooter() {
  return (
    <footer className="border-t border-line-strong bg-bg">
      <div className="wrap flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          {SITE.name} · {new Date().getFullYear()}
        </p>
        <div className="flex items-center gap-6">
          <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
            GitHub
          </a>
          <a href={SITE.linkedinUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
            LinkedIn
          </a>
          <a href="#top" className={LINK}>
            Back to top
          </a>
        </div>
      </div>
    </footer>
  );
}
