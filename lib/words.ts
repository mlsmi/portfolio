const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** A small number at the start of a sentence: "Eight", then figures from 11 on. */
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n);
}
