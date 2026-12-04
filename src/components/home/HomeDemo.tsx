"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/** The recording of the real tool, made by scripts/record-demo.ts. WebM first, because it is the smaller of the two. */
export const DEMO_FILES = {
  webm: "/demo/explain-contract.webm",
  mp4: "/demo/explain-contract.mp4",
  poster: "/demo/explain-contract-poster.jpg",
} as const;

export const DEMO_LABEL =
  "A screen recording of the Explain a contract tool with its sample contract. It shows the key terms, then the list of risks, where choosing one jumps to the highlighted clause on page 3, then a question answered with quotes from the contract.";

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the person has asked their device for less motion. Always false while the page is built on the server. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/** The things a person does that end the browser's measurement of the largest paint. */
const FIRST_INPUTS = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"] as const;

/**
 * True once the picture and video may load: the visitor has started using the page (scrolled, tapped or typed) and
 * the frame is on screen or about to be. Until then nothing is requested, so the demo cannot become the largest
 * paint or slow the headline. Those are the same inputs the browser uses to stop timing the largest paint.
 * See DECISIONS.md, D34.
 */
function useLoadWhenReady(frame: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  const [used, setUsed] = useState(false);

  useEffect(() => {
    // Already scrolled before this ran, for example when the browser restored the position.
    if (window.scrollY > 0) {
      const t = window.setTimeout(() => setUsed(true), 0);
      return () => window.clearTimeout(t);
    }
    const stop = () => FIRST_INPUTS.forEach((e) => window.removeEventListener(e, onInput));
    function onInput() {
      stop();
      setUsed(true);
    }
    FIRST_INPUTS.forEach((e) => window.addEventListener(e, onInput, { passive: true }));
    return stop;
  }, []);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    // A browser without IntersectionObserver is rare. It simply gets the demo once the visitor starts using the page.
    if (typeof IntersectionObserver === "undefined") {
      const t = window.setTimeout(() => setNear(true), 0);
      return () => window.clearTimeout(t);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [frame]);

  return near && used;
}

const PLAY = "M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z";
const PAUSE = "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z";

/** The video and its play/pause button. With reduced motion it waits, showing the picture, until play is pressed. */
export function DemoVideo({ reducedMotion, startNow = false }: { reducedMotion: boolean; startNow?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);

  // Someone who pressed play has asked for it, so reduced motion does not hold it back.
  const autoplay = startNow || !reducedMotion;
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    // Autoplay is allowed because the video is muted. If a browser refuses anyway, the picture and the button remain.
    if (autoplay) void v.play().catch(() => undefined);
    else v.pause();
  }, [autoplay]);

  function toggle() {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  }

  const waiting = !autoplay && !started;
  return (
    <>
      <video
        ref={video}
        className="demo__video"
        aria-label={DEMO_LABEL}
        poster={DEMO_FILES.poster}
        width={1280}
        height={800}
        autoPlay={autoplay}
        muted
        loop
        playsInline
        preload="metadata"
        onPlay={() => {
          setPlaying(true);
          setStarted(true);
        }}
        onPause={() => setPlaying(false)}
      >
        <source src={DEMO_FILES.webm} type="video/webm" />
        <source src={DEMO_FILES.mp4} type="video/mp4" />
      </video>
      <button type="button" className={`demo__toggle${waiting ? " demo__toggle--start" : ""}`} onClick={toggle} aria-label={playing ? "Pause the demo" : "Play the demo"}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d={playing ? PAUSE : PLAY} fill="currentColor" />
        </svg>
      </button>
    </>
  );
}

/** A short recording of the real tool, in a browser-style frame, under the home page headline. */
export function HomeDemo() {
  const screen = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const ready = useLoadWhenReady(screen);
  // Pressing play on the placeholder loads and starts the video at once, whatever else has happened.
  const [asked, setAsked] = useState(false);
  const show = ready || asked;

  return (
    <figure className="demo">
      <div className="demo__frame">
        <div className="demo__bar" aria-hidden="true">
          <span className="demo__dots">
            <i />
            <i />
            <i />
          </span>
          <span className="demo__address">unwafffle.com/tools/explain-contract</span>
        </div>
        <div className="demo__screen" ref={screen} data-ready={show}>
          {show ? (
            <DemoVideo reducedMotion={reduced} startNow={asked} />
          ) : (
            <button type="button" className="demo__toggle demo__toggle--start" aria-label="Play the demo" onClick={() => setAsked(true)}>
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
                <path d={PLAY} fill="currentColor" />
              </svg>
            </button>
          )}
          {/* Without JavaScript nothing above runs, so offer the video as a normal player that waits to be played. */}
          <noscript>
            <video className="demo__video" aria-label={DEMO_LABEL} poster={DEMO_FILES.poster} width={1280} height={800} controls muted playsInline preload="none">
              <source src={DEMO_FILES.webm} type="video/webm" />
              <source src={DEMO_FILES.mp4} type="video/mp4" />
            </video>
          </noscript>
        </div>
      </div>
      <figcaption className="demo__caption">
        The sample contract, explained. Every point is quoted from the page. <Link href="/tools/explain-contract">Try it yourself</Link>
      </figcaption>
    </figure>
  );
}
