"use client";

import { type ReactNode, useRef } from "react";

/** The browser opens and closes the dialog itself (invoker commands), script or not. React only passes these on. */
const invoke = (id: string, command: "show-modal" | "close") => ({ commandfor: id, command });
const invokes = () => "commandForElement" in HTMLButtonElement.prototype;

/**
 * A button, and the modal sheet it opens: from the side, or on a phone from
 * below (`low`). A native dialog, so the page behind it is out of reach,
 * focus goes in and comes back, Escape closes it, and its text is in the
 * server HTML. Following a link inside closes it too.
 */
export function Sheet({
  id,
  title,
  opener,
  openerClass = "button",
  openerLabel,
  low,
  children,
}: {
  id: string;
  title: string;
  opener: ReactNode;
  openerClass?: string;
  openerLabel?: string;
  low?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const onClick = (event: React.MouseEvent) => {
    const target = event.target as Element;
    // The dialog itself is only hit beside its content: on the backdrop.
    if (target === dialog.current || target.closest("a[href^='#'], a[href^='/#']")) dialog.current?.close();
  };
  return (
    <>
      <button
        type="button"
        {...invoke(id, "show-modal")}
        aria-haspopup="dialog"
        aria-label={openerLabel}
        className={openerClass}
        onClick={() => {
          if (!invokes()) dialog.current?.showModal();
        }}
      >
        {opener}
      </button>
      <dialog ref={dialog} id={id} aria-labelledby={`${id}-name`} data-low={low} className="sheet" onClick={onClick}>
        <div className="sheet-body">
          <div className="sheet-head">
            <h3 id={`${id}-name`} className="display">
              {title}
            </h3>
            <form method="dialog">
              <button type="submit" className="button">
                Close
              </button>
            </form>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
