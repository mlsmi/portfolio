import { VANISHED } from "@/lib/cases";

/** Pages to a square. */
const EACH = 100;
const LEFT = Math.round((VANISHED.pages - VANISHED.lost) / EACH);
const ALL = Math.round(VANISHED.pages / EACH);

/** buybitcoinsmart: one build that reported success, a square for every hundred pages it should have had. The full ones were there. */
export function Vanished() {
  return (
    <figure className="vanished">
      <div aria-hidden>
        {Array.from({ length: ALL }, (_, i) => (
          <i key={i} data-there={i < LEFT || undefined} />
        ))}
      </div>
      <figcaption>Each square is a hundred pages.</figcaption>
    </figure>
  );
}
