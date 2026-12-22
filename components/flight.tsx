/**
 * The stretch between the hero and the calendar, where the camera drops
 * in among the towers and climbs out again. It explains what the visitor
 * is flying through. Without the 3D view it is an ordinary paragraph.
 */
export function Flight({ total }: { total: number }) {
  return (
    <div data-world-flight className="flight">
      <div className="flight-copy">
        <div data-world-statement className="bleed">
          <p className="display max-w-[9ch] text-[clamp(3.75rem,9.5vw,9rem)] text-ink">Every tower is one day.</p>
          <p className="mt-6 max-w-[38ch] text-lg leading-relaxed text-ink/80">
            Its height is that day&apos;s GitHub contributions, and every floor is four of them.{" "}
            {total.toLocaleString("en-US")} in a year, drawn to scale.
          </p>
        </div>
      </div>
    </div>
  );
}
