"use client";

import { NewTab } from "@/components/arrows";
import { useEffect, useRef, useState } from "react";

import { videoUrl } from "@/lib/projects";

/**
 * Gameplay video. Without JS it is a link to YouTube; with it, the player
 * (privacy-enhanced youtube-nocookie.com) opens over the page. Nothing
 * loads from YouTube before that press. The product's screen
 * (components/screen.tsx) plays it as well.
 */
export function Trailer({ youtubeId, name }: { youtubeId: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const play = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || !dialog.current) return;
      event.preventDefault();
      setOpen(true);
      dialog.current.showModal();
    };
    const links = [button.current, button.current?.closest("[data-beat]")?.querySelector<HTMLAnchorElement>("[data-plays]")];
    links.forEach((link) => link?.addEventListener("click", play));
    return () => links.forEach((link) => link?.removeEventListener("click", play));
  }, []);

  return (
    <>
      <a ref={button} href={videoUrl(youtubeId)} target="_blank" rel="noopener noreferrer" className="button">
        <svg aria-hidden viewBox="0 0 12 14" className="h-3 w-2.5 fill-current">
          <path d="M0 0l12 7-12 7z" />
        </svg>
        <span className="sr-only">Watch </span>Gameplay
        <NewTab />
      </a>
      <dialog
        ref={dialog}
        className="trailer"
        aria-label={`${name} gameplay video`}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
      >
        <form method="dialog">
          <button className="button">Close</button>
        </form>
        {open ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
            title={`${name} gameplay video`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
          />
        ) : null}
      </dialog>
    </>
  );
}
