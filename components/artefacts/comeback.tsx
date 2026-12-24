import { COMEBACK } from "@/lib/cases";

/** AirdropStop: from its first commit to the day it was brought back, with the 615 days it was gone in between. */
export function Comeback() {
  return (
    <ol className="comeback">
      {COMEBACK.map(({ when, what }) => (
        <li key={when}>
          <b>{when}</b> {what}
        </li>
      ))}
    </ol>
  );
}
