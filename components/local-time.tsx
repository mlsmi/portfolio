"use client";

import { useSyncExternalStore } from "react";

const FORMAT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Tallinn" });

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 10_000);
  return () => window.clearInterval(timer);
}

/** ", 14:32 right now": the owner's clock, added after hydration. */
export function LocalTime() {
  const time = useSyncExternalStore(
    subscribe,
    () => FORMAT.format(new Date()),
    () => null,
  );
  return time ? (
    <>
      , <span className="whitespace-nowrap">{time} right now</span>
    </>
  ) : null;
}
