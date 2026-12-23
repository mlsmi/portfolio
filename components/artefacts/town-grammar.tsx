import { TOWNS } from "@/lib/cases";
import { signOf } from "@/lib/skyline/dots";

/**
 * Ilusalong24: "in this town" in four languages, with what each has to add
 * to the town's name. In the city a board of dots says it, one town after
 * the other or whichever is picked here; the table is for the page without
 * it, and for screen readers.
 */
export function TownGrammar() {
  return (
    <div className="grammar">
      <table>
        <caption className="sr-only">How four town names change to mean &quot;in this town&quot;</caption>
        <thead>
          <tr>
            <th scope="col">English</th>
            <th scope="col">Estonian</th>
            <th scope="col">Russian</th>
            <th scope="col">Finnish</th>
          </tr>
        </thead>
        <tbody>
          {TOWNS.map((town) => (
            <tr key={town.name}>
              {signOf(town).map(({ tongue, parts }, i) => {
                const words = parts.map(({ text, own }) => (own ? <b key={text}>{text}</b> : text));
                return i === 0 ? (
                  <th key={tongue} scope="row">
                    {words}
                  </th>
                ) : (
                  <td key={tongue} lang={tongue.toLowerCase()}>
                    {words}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="towns">
        <p>
          <i aria-hidden /> What a language adds to the name
        </p>
        <div role="group" aria-label="Show a town on the board">
          {TOWNS.map((town, i) => (
            <button key={town.name} type="button" data-world-pick={`board:${i}`} aria-pressed={i === 0}>
              {town.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
