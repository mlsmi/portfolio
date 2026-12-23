const WAYS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -Infinity, End: Infinity };

/** Where a key takes the focus in a list of `count`, from its `at`-th: nowhere past its ends. */
export const roam = (count: number, at: number, key: string) => (key in WAYS ? Math.min(count - 1, Math.max(0, at + WAYS[key])) : at);

/**
 * A list of buttons takes the Tab key one press, on the one that has a
 * tabindex of 0. From there the arrow keys, Home and End go through it,
 * and the Tab key comes back to where they left off.
 */
export function rove(list: HTMLElement, event: { key: string; target: EventTarget | null; preventDefault: () => void }) {
  const keys = Array.from(list.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
  const at = keys.indexOf(event.target as HTMLButtonElement);
  const to = at < 0 ? at : roam(keys.length, at, event.key);
  if (at < 0 || !(event.key in WAYS)) return;
  event.preventDefault();
  keys.forEach((key, i) => (key.tabIndex = i === to ? 0 : -1));
  keys[to].focus();
}
