"use client";

import { useSyncExternalStore } from "react";

import { SITE } from "@/lib/site-config";

const never = () => () => {};

/** The device's own share sheet with the brief in it, on browsers that have one. */
export function ShareBrief() {
  const can = useSyncExternalStore(
    never,
    () => "share" in navigator,
    () => false,
  );
  if (!can) return null;
  return (
    <button
      type="button"
      className="button"
      onClick={() => navigator.share({ title: `${SITE.name}, ${SITE.role}`, url: `${location.origin}/brief` }).catch(() => {})}
    >
      Send it to someone
    </button>
  );
}
