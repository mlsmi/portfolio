import type { CSSProperties } from "react";

import { MESSAGE_PARTS } from "@/lib/cases";

/** What a message passes on its way to an answer, in the product's own terms. */
export function MessagePath() {
  return (
    <div className="artefact">
      <div className="artefact-head">
        <p className="artefact-title">What stands behind one message</p>
      </div>
      <ol className="path" style={{ "--n": MESSAGE_PARTS.length } as CSSProperties}>
        {MESSAGE_PARTS.map((part, i) => (
          <li key={part.name} style={{ "--i": i } as CSSProperties}>
            <b>{part.name}</b>
            <span>{part.what}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
