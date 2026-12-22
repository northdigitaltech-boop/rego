"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

/** Room the two floating buttons take up: from the right edge, and up from the
    bottom edge, including the phone's bottom navigation under them. */
const FLOAT_WIDTH = 76;
const FLOAT_HEIGHT = 248;

/**
 * True while something marked `data-keep-clear` is underneath the floating
 * buttons — today, the search box on the homepage, whose Search button they
 * covered on a phone. They come back as soon as it has scrolled away.
 */
export function useKeepClear(): boolean {
  const pathname = usePathname();
  const [covered, setCovered] = React.useState(false);

  React.useEffect(() => {
    setCovered(false);
    const el = document.querySelector<HTMLElement>("[data-keep-clear]");
    if (!el || typeof IntersectionObserver === "undefined") return;

    let io: IntersectionObserver | null = null;
    const watch = () => {
      io?.disconnect();
      io = new IntersectionObserver(
        ([entry]) =>
          setCovered(
            entry.isIntersecting && entry.boundingClientRect.right > window.innerWidth - FLOAT_WIDTH
          ),
        /* Only the strip of the screen the buttons sit in. */
        { rootMargin: `-${Math.max(0, window.innerHeight - FLOAT_HEIGHT)}px 0px 0px 0px` }
      );
      io.observe(el);
    };
    watch();
    window.addEventListener("resize", watch);
    return () => {
      io?.disconnect();
      window.removeEventListener("resize", watch);
    };
  }, [pathname]);

  return covered;
}
