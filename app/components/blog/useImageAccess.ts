"use client";

import { useEffect, useState } from "react";

export type ImageAccess = "checking" | "ok" | "blocked";

// One probe per URL per page load, shared by every component that shows it.
const probes = new Map<string, Promise<boolean>>();

function probe(url: string): Promise<boolean> {
  let p = probes.get(url);
  if (!p) {
    p = fetch(`/api/image-access?url=${encodeURIComponent(url)}`)
      .then((r) => (r.ok ? r.json() : { accessible: false }))
      .then((d) => d.accessible === true)
      .catch(() => false);
    probes.set(url, p);
  }
  return p;
}

/** Whether the image URL is publicly fetchable. Restricted assets resolve to "blocked". */
export function useImageAccess(url: string | undefined | null): ImageAccess {
  const [state, setState] = useState<ImageAccess>(url ? "checking" : "blocked");

  useEffect(() => {
    if (!url) {
      setState("blocked");
      return;
    }
    let live = true;
    setState("checking");
    probe(url).then((ok) => live && setState(ok ? "ok" : "blocked"));
    return () => {
      live = false;
    };
  }, [url]);

  return state;
}
