import { QUOTE, TOWNS } from "@/lib/cases";
import { longDate } from "@/lib/github/calendar";

/** AirdropStop: a published status and the words in the project's own page that it stands on. */
export function StatusQuote() {
  const [before, after] = QUOTE.quote.split(QUOTE.because);
  return (
    <figure className="quote">
      <p>
        <b>{QUOTE.project}</b>
        <span>{QUOTE.status}</span>
      </p>
      <blockquote>
        {before}
        <mark>{QUOTE.because}</mark>
        {after}
      </blockquote>
      <figcaption>
        {QUOTE.source}, checked {longDate(QUOTE.checked)}
      </figcaption>
    </figure>
  );
}

/** The part of `form` that `name` does not share, so the ending can be lit. */
function ending(name: string, form: string): [string, string] {
  let i = 0;
  while (i < form.length && form[i] === name[i]) i++;
  return [form.slice(0, i), form.slice(i)];
}

/** Ilusalong24: "in this town" in three languages, with what the town's name had to grow. */
export function TownGrammar() {
  return (
    <table className="grammar">
      <caption className="sr-only">How four town names change to mean &quot;in this town&quot;</caption>
      <thead>
        <tr>
          <th scope="col">In</th>
          <th scope="col">Estonian</th>
          <th scope="col">Russian</th>
          <th scope="col">Finnish</th>
        </tr>
      </thead>
      <tbody>
        {TOWNS.map((town) => {
          const et = ending(town.name, town.et);
          const ru = ending(town.ruName, town.ru.replace("в ", ""));
          const fi = ending(town.fiName, town.fi);
          return (
            <tr key={town.name}>
              <th scope="row">{town.name}</th>
              <td lang="et">
                {et[0]}
                <b>{et[1]}</b>
              </td>
              <td lang="ru">
                <b>в</b> {ru[0]}
                <b>{ru[1]}</b>
              </td>
              <td lang="fi">
                {fi[0]}
                <b>{fi[1]}</b>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
