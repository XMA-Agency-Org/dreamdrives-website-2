import posthog from "posthog-js";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY || "";
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com";

let initialized = false;

export function initPostHog() {
  if (typeof window === "undefined" || initialized || !POSTHOG_KEY) {
    return;
  }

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

  initialized = true;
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
  if (!initialized) return;

  posthog.capture("contact_form_submit", {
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
  if (!initialized) return;

  posthog.capture("car_detail_view", {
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
  if (!initialized) return;

  posthog.capture("car_listing_filter", {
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
