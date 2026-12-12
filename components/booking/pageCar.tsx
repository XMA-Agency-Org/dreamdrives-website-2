"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * The car the current page is about (model landing page or /cars/<slug>). Pages render <PageCar />; the sticky bar
 * (mounted once in the layout, so it cannot read the page's params) reads it, so "Book" and WhatsApp carry the car.
 */
/** name only when the page is about one car; a model page with several cars passes its first car's slug and its own WhatsApp opener (text). */
export interface PageCarInfo { slug: string; name?: string; text?: string }

let current: PageCarInfo | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function PageCar({ slug, name, text }: PageCarInfo) {
  useEffect(() => {
    current = { slug, name, text };
    emit();
    return () => { if (current?.slug === slug) { current = null; emit(); } };
  }, [slug, name, text]);
  return null;
}

export function usePageCar(): PageCarInfo | null {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => current,
    () => null,
  );
}
