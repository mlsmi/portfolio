/** Said with a link that leaves the page, where nothing shows it. */
export function NewTab() {
  return <span className="sr-only">, in a new tab</span>;
}

/** Leaves the page. */
export function Out() {
  return (
    <>
      <NewTab />
      <svg aria-hidden viewBox="0 0 12 12" className="size-3">
        <path d="M2 10 10 2M4 2h6v6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </>
  );
}

/** Further down this one. */
export function Down() {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="size-3">
      <path d="M6 1v10M2 7l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
