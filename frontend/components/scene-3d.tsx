"use client";

import { useEffect, useRef } from "react";
import type { SceneVariant } from "./scene-3d-world";

// A decorative WebGL scene. three.js and the scene code load only after the page is interactive
// (on small screens, only after the first interaction), so they never hold up the first paint; without WebGL the box simply stays empty. With reduced
// motion the scene renders once, standing still.
export function Scene3D({ variant, className }: { variant: SceneVariant; className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = () =>
      import("./scene-3d-world")
        .then(({ mountScene }) => {
          if (cancelled) return;
          cleanup = mountScene(element, variant, still);
          element.classList.add("is-ready");
        })
        .catch(() => {
          // WebGL unavailable or blocked: the scene is decorative, so leave the space quiet.
        });
    const hasIdle = "requestIdleCallback" in window;
    let idle = 0;
    let timer = 0;
    const schedule = () => {
      if (cancelled || idle || timer) return;
      if (hasIdle) idle = window.requestIdleCallback(start, { timeout: 1200 });
      else timer = window.setTimeout(start, 200);
    };
    // On phones and tablets, building the scene costs a second or more of main-thread time, which
    // made the homepage slow to become usable (Lighthouse mobile 63). There it waits for the first
    // scroll, tap or key press, so the page is interactive before three.js runs.
    const wake = ["scroll", "pointerdown", "keydown", "touchstart"] as const;
    const onWake = () => {
      for (const type of wake) window.removeEventListener(type, onWake);
      schedule();
    };
    if (window.matchMedia("(min-width: 1100px)").matches) schedule();
    else for (const type of wake) window.addEventListener(type, onWake, { passive: true, once: true });
    return () => {
      cancelled = true;
      for (const type of wake) window.removeEventListener(type, onWake);
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
      cleanup?.();
      element.classList.remove("is-ready");
    };
  }, [variant]);

  return <div ref={host} className={`scene-3d${className ? ` ${className}` : ""}`} aria-hidden="true" />;
}
