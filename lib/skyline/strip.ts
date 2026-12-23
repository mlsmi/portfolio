/**
 * In an upright window the products share a strip of the city along its
 * top (app/styles/strip.css), and the words pass under that. These say at
 * which height of the window the city turns to what the words are about.
 */

/** How much of the window the strip takes, if that is not a very low one (--strip). */
export const STRIP = 0.4;
/** The next section's name has come up to a quarter of what the strip leaves: of the one before it nothing is left to read. */
export const COMES = STRIP + (1 - STRIP) / 4;
/** The first of them does not wait for that: before it stands the whole city, which one leaves for it as its name comes in below. */
export const FIRST = 0.97;
/** Within a section, the words on what is shown next have come up to the middle of that: there they are read. */
export const TELLS = STRIP + (1 - STRIP) / 2;
/** The great words of the last section, round which the whole window opens. */
export const OPENS = COMES;

/** The height of the window with all of its bars out, given how high the strip is there. */
export const lowest = (height: number, strip: number) => Math.min(height, strip / STRIP);
