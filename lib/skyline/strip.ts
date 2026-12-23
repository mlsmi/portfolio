/**
 * In an upright window the products share a strip of the city along its
 * top (app/styles/strip.css), and the words pass under that. These say at
 * which height of the window the city turns to what the words are about.
 */

/** How much of the window the strip takes, if that is not a very low one (--strip). */
export const STRIP = 0.4;
/** Words have come up to the middle of what the strip leaves: there they are read. */
export const COMES = (STRIP + 1) / 2;
/** The great words of the last section, round which the whole window opens: a little later, for the last ones before them are read under the strip. */
export const OPENS = 0.58;

/** The height of the window with all of its bars out, given how high the strip is there. */
export const lowest = (height: number, strip: number) => Math.min(height, strip / STRIP);
