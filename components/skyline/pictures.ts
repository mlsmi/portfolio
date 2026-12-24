import { motionPaused } from "@/lib/motion";

import type { Look, Region, SkylineRenderer } from "./renderer";

const WHOLE: Region = [0, 0, 1, 1];

/** One product's screen: where its picture comes from. */
type Feed = {
  image: HTMLImageElement | null;
  video: HTMLVideoElement | null;
  /** On a wide window, and on a tall one. */
  looks: [Look, Look] | null;
  painted: "none" | "image" | "video";
  videoTime: number;
  metered: number;
};

/**
 * The pictures on the products' screens. They are the figures' own images
 * (components/screen.tsx), or videos where there are any: `data-crop` says
 * which part of one shows, `data-tall` which on a tall window, `data-gain`
 * how much a dim one is brightened, `data-glow` the colour of its light.
 */
export function pictures(world: HTMLElement, renderer: SkylineRenderer, wake: () => void) {
  const feeds: Feed[] = Array.from(world.querySelectorAll<HTMLElement>("[data-world-screen]")).map((el) => {
    const image = el.querySelector("img");
    const video = el.querySelector("video");
    const { crop, tall, gain, glow } = el.dataset;
    const look = (part?: string): Look => ({ region: part ? (part.split(",").map(Number) as Region) : WHOLE, gain: Number(gain) || 1, glow });
    return { image, video, looks: image || video ? [look(crop), look(tall ?? crop)] : null, painted: "none", videoTime: -1, metered: 0 };
  });
  let loading = false;
  for (const { image, video } of feeds) {
    image?.addEventListener("load", wake);
    video?.addEventListener("loadeddata", wake);
  }

  return {
    count: feeds.length,
    looks: (wide: boolean) => feeds.map((feed) => feed.looks?.[wide ? 0 : 1] ?? null),

    /** They load once the ride is under way, not with the page. */
    load() {
      if (loading) return;
      loading = true;
      for (const feed of feeds) if (feed.image) feed.image.loading = "eager";
    },

    /** Brings the pictures on the screens that are showing up to date. */
    show(power: number[], clock: number) {
      feeds.forEach((feed, i) => {
        const on = power[i] > 0.01;
        const { video, image } = feed;
        if (video) {
          const play = on && !motionPaused();
          if (play && video.paused) {
            if (video.preload !== "auto") video.preload = "auto";
            video.play().catch(() => {});
          } else if (!play && !video.paused) video.pause();
          if (on && video.readyState >= 2 && video.currentTime !== feed.videoTime) {
            feed.videoTime = video.currentTime;
            const meter = clock - feed.metered > 0.2;
            if (meter) feed.metered = clock;
            renderer.paint(i, video, meter || feed.painted !== "video");
            feed.painted = "video";
          }
        }
        if (feed.painted === "none" && image?.complete && image.naturalWidth > 0) {
          renderer.paint(i, image);
          feed.painted = "image";
        }
      });
    },

    dispose() {
      for (const { image, video } of feeds) {
        image?.removeEventListener("load", wake);
        video?.removeEventListener("loadeddata", wake);
        video?.pause();
      }
    },
  };
}
