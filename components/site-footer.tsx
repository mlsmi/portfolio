import { NewTab } from "@/components/arrows";
import { SITE } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="footer front">
      <div className="wrap">
        <p>
          {SITE.name}, {new Date().getFullYear()}. One WebGL2 renderer, no 3D library.{" "}
          <a href={SITE.sourceUrl} target="_blank" rel="noopener noreferrer" className="link">
            Read the source
            <NewTab />
          </a>
        </p>
        <a href="#top" className="link">
          Back to top
        </a>
      </div>
    </footer>
  );
}
