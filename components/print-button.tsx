"use client";

/** Printing is the browser's: its dialog also saves a PDF. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="button button-solid needs-js">
      Print or save as PDF
    </button>
  );
}
