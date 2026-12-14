import type { PostHog } from "posthog-js";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || "";
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com";

let initialized = false;
let ph: PostHog | null = null;
const queue: [string, Record<string, unknown>, Date][] = [];

/**
 * PostHog (~60 KB compressed, plus the recorder) loads once the page is idle instead of with the page:
 * on a phone from an ad it was the third-largest script before the first paint (Dec 2026). Events from
 * before it loads wait here and go out with their real time.
 */
export function capture(event: string, props: Record<string, unknown> = {}) {
  if (!POSTHOG_KEY || typeof window === "undefined") return;
  if (ph) ph.capture(event, props);
  else queue.push([event, props, new Date()]);
}

export function initPostHog() {
  if (typeof window === "undefined" || initialized || !POSTHOG_KEY) {
    return;
  }
  initialized = true;
  const load = () => import("posthog-js").then(({ default: posthog }) => {
    start(posthog);
    ph = posthog;
    for (const [event, props, timestamp] of queue.splice(0)) posthog.capture(event, props, { timestamp });
  }).catch(() => {});
  if ("requestIdleCallback" in window) window.requestIdleCallback(load, { timeout: 1500 });
  else setTimeout(load, 1000);
}

function start(posthog: PostHog) {
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    defaults: "2026-01-30",
    // AnalyticsTracker sends the one $pageview per page (first load and every route change). With true here,
    // PostHog sent its own on load as well: 1,913 of 3,349 page loads were counted twice (26 Nov to 11 Dec 2026).
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: true,
    persistence: "localStorage",
  });
}

export function isAnalyticsConfigured(): boolean {
  return Boolean(POSTHOG_KEY);
}

interface WhatsAppClickData {
  carName?: string;
  carBrand?: string;
  carCategory?: string;
  carPrice?: number;
  source:
    | "floating_cta"
    | "car_card"
    | "car_detail"
    | "booking_section"
    | "header"
    | "footer"
    | "mobile_menu";
}

/** Superseded by the site-wide lead click handler (components/providers/AnalyticsProvider.tsx). Kept as a no-op so old call sites compile. */
export function trackWhatsAppClick(_data: WhatsAppClickData) {}

interface ContactFormData {
  formType: "inquiry" | "general" | "booking";
}

export function trackContactFormSubmit(data: ContactFormData) {
  capture("contact_form_submit", {
    form_type: data.formType,
  });

  if (typeof window !== "undefined" && window.gtag) {
    window.gtag("event", "generate_lead", {
      event_category: "engagement",
      event_label: data.formType,
    });
  }
}

interface CarDetailViewData {
  carName: string;
  carBrand: string;
  carCategory: string;
  carPrice: number;
  carSlug: string;
}

export function trackCarDetailView(data: CarDetailViewData) {
  capture("car_detail_view", {
    car_name: data.carName,
    car_brand: data.carBrand,
    car_category: data.carCategory,
    car_price: data.carPrice,
    car_slug: data.carSlug,
  });

  if (typeof window !== "undefined" && window.gtag) {
    window.gtag("event", "view_item", {
      currency: "AED",
      value: data.carPrice,
      items: [
        {
          item_id: data.carSlug,
          item_name: data.carName,
          item_brand: data.carBrand,
          item_category: data.carCategory,
          price: data.carPrice,
        },
      ],
    });
  }
}

interface FilterData {
  filterType: "brand" | "category" | "price" | "search";
  filterValue: string;
}

export function trackCarFilter(data: FilterData) {
  capture("car_listing_filter", {
    filter_type: data.filterType,
    filter_value: data.filterValue,
  });
}

/** Superseded by the site-wide lead click handler. No-op. */
export function trackPhoneClick(_source: string) {}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}
