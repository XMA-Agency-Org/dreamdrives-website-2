"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, CalendarDays, MapPin, ArrowLeft, ChevronRight } from "lucide-react";
import { FaWhatsapp } from "@react-icons/all-files/fa/FaWhatsapp";
import { aed, daysBetween, estimate, isoDate } from "@/lib/pricing";
import { waHref } from "@/lib/contact";
import { trackEvent, trackLead } from "@/lib/track";
import { cn } from "@/lib/utils";
import type { BookingCar } from "./types";

/**
 * "Book your car": two steps, then WhatsApp opens with the request already written.
 *   1. Which car (skipped when the button names one: model pages, car pages, the sticky bar on them).
 *   2. Which dates. Opens filled with 3 days from tomorrow, so the price and a live WhatsApp button show at once.
 *      12 to 14 Dec 2026, empty dates: 11 visitors from ads opened it, none picked a date, none sent (recordings:
 *      they saw two blank boxes and a grey button, then closed). Edits are tracked (dates_default on submit) so
 *      Basel can tell a guessed 3 days from real dates. "Just chat" below the button catches the rest.
 * Any element with data-book opens it (data-car = slug, data-from / data-to = yyyy-mm-dd), so server-rendered
 * buttons need no client code. Taps that land before this mounts are queued by the inline script in the layout.
 */

/** For people with no one car in mind. Matched against the live fleet; the message names the type. */
const TYPES: { id: string; label: string; msg: string; match: (c: BookingCar) => boolean }[] = [
  { id: "gclass", label: "G-Class", msg: "Any Mercedes G-Class", match: (c) => /g63|g-class/i.test(c.slug) },
  { id: "lamborghini", label: "Lamborghini", msg: "Any Lamborghini", match: (c) => c.brand === "lamborghini" },
  { id: "suv", label: "Luxury SUV", msg: "Any luxury SUV", match: (c) => c.category === "suv" && c.pricing.daily >= 750 },
  { id: "seven", label: "7 seater", msg: "Any 7 seater", match: (c) => c.seats >= 7 },
  { id: "sedan", label: "Sedan", msg: "Any sedan", match: (c) => c.category === "sedan" },
  { id: "everyday", label: "Everyday car", msg: "Any everyday car", match: (c) => c.pricing.daily <= 350 },
];

const DEFAULT_DAYS = 3;

const QUICK = [
  { id: "1", label: "1 day", days: 1 },
  { id: "3", label: "3 days", days: 3 },
  { id: "7", label: "A week", days: 7 },
] as const;

const AREAS = ["Dubai Marina", "Downtown Dubai", "Palm Jumeirah", "JBR", "Business Bay", "DXB Airport", "Jumeirah", "Deira", "DIFC", "Al Barsha"];

const addDays = (iso: string, n: number) => isoDate(new Date(Date.parse(`${iso}T12:00:00`) + n * 86400000));

declare global {
  interface Window { __ddBook?: { car?: string; from?: string; to?: string; src?: string } | null }
}

export function BookingDialog({ cars: input }: { cars: BookingCar[] }) {
  const cars = useMemo(() => [...input].filter((c) => c.pricing.daily > 0).sort((a, b) => b.pricing.daily - a.pricing.daily), [input]);
  const ref = useRef<HTMLDialogElement>(null);
  const today = isoDate(new Date());
  const [step, setStep] = useState<1 | 2>(1);
  const [slug, setSlug] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loc, setLoc] = useState("");
  const [showLoc, setShowLoc] = useState(false);
  const [showTypes, setShowTypes] = useState(false);
  const [src, setSrc] = useState("booking_form");
  const datesLogged = useRef(false);
  const touched = useRef(false);

  const days = from && to ? daysBetween(from, to) : 0;
  const type = slug.startsWith("type:") ? TYPES.find((t) => `type:${t.id}` === slug) : undefined;
  // A type has no single price: estimate its least expensive car, labelled "from".
  const car = type ? [...cars.filter(type.match)].sort((a, b) => a.pricing.daily - b.pricing.daily)[0] : cars.find((c) => c.slug === slug);
  const est = car && days ? estimate(car.pricing, days) : null;
  const carLabel = type ? type.msg : car?.name;

  const open = useCallback((opts: { car?: string; from?: string; to?: string; src?: string }) => {
    const known = opts.car && cars.some((c) => c.slug === opts.car) ? opts.car : "";
    setSlug(known);
    setStep(known ? 2 : 1);
    const start = opts.from ?? addDays(today, 1);
    setFrom(start);
    setTo(opts.to ?? addDays(start, DEFAULT_DAYS));
    touched.current = !!opts.from;
    setLoc(""); setShowLoc(false); setShowTypes(false);
    datesLogged.current = false;
    setSrc(opts.src ?? "booking_form");
    ref.current?.showModal();
    trackEvent("booking_form_open", { car: opts.car, source: opts.src, step: known ? 2 : 1 });
  }, [cars, today]);

  // One delegated listener: any [data-book] element opens the sheet. A tap queued before hydration opens it now.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-book]") as HTMLElement | null;
      if (!el) return;
      e.preventDefault();
      open({ car: el.dataset.car, from: el.dataset.from, to: el.dataset.to, src: el.dataset.src });
    };
    document.addEventListener("click", onClick);
    const queued = window.__ddBook;
    window.__ddBook = null;
    if (queued) queueMicrotask(() => open(queued));
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  // Dates start filled, so "step_dates" means the visitor changed them.
  const markDates = (n: number) => {
    touched.current = true;
    if (!datesLogged.current && n > 0) {
      datesLogged.current = true;
      trackEvent("booking_step_dates", { car: carLabel, days: n, source: src });
    }
  };

  const pick = (value: string) => {
    setSlug(value);
    setStep(2);
    trackEvent("booking_step_car", { car: value, source: src });
  };
  const quick = (n: number) => { const start = from || addDays(today, 1); setFrom(start); setTo(addDays(start, n)); markDates(n); };
  const onFrom = (v: string) => {
    if (!v) return;
    const keep = days > 0 ? days : DEFAULT_DAYS, next = !to || to <= v ? addDays(v, keep) : to;
    setFrom(v); setTo(next); markDates(daysBetween(v, next));
  };
  const onTo = (v: string) => { if (!v) return; setTo(v); markDates(from ? daysBetween(from, v) : 0); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!carLabel || !est) return;
    const leadRef = trackLead({ kind: "whatsapp", src: "booking_form", car: carLabel, price: type ? undefined : car?.pricing.daily, days: est.days });
    trackEvent("booking_submit", { car: carLabel, car_type: type?.id, days: est.days, value: type ? undefined : est.total, placement: src, has_location: !!loc, dates_default: !touched.current });
    const href = waHref({ src: "booking_form", car: carLabel, from, to, loc: loc.trim() || undefined, est: est.total, days: est.days });
    const url = `${href}&ref=${leadRef}`;
    // Same-origin /go/wa then a 302 to wa.me; if the browser blocks the new tab, continue in this one.
    if (!window.open(url, "_blank")) window.location.assign(url);
    ref.current?.close();
  };

  const field = "h-12 w-full rounded-xl bg-foreground/[0.04] px-4 text-foreground ring-1 ring-inset ring-foreground/12 outline-none transition focus:ring-primary-500";
  const label = "mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-muted";
  const chip = (on: boolean) => cn("h-11 rounded-full px-4 text-sm font-medium ring-1 ring-inset transition",
    on ? "bg-foreground text-background ring-foreground" : "ring-foreground/15 text-foreground-muted hover:text-foreground");

  return (
    <dialog
      ref={ref}
      aria-label="Book your car"
      className="m-auto w-[min(560px,calc(100vw-1.5rem))] rounded-[2rem] bg-transparent p-0 text-foreground backdrop:bg-black/70 backdrop:backdrop-blur-sm open:animate-[rise_0.4s_cubic-bezier(0.32,0.72,0,1)_both]"
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
    >
      <div className="bezel">
        <form onSubmit={submit} className="bezel-core relative max-h-[90dvh] overflow-y-auto p-6 sm:p-8">
          <button type="button" onClick={() => ref.current?.close()} className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-foreground/5 text-foreground-muted hover:text-foreground" aria-label="Close">
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>

          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-subtle">Step {step} of 2</p>
          <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.02em]">{step === 1 ? "Which car?" : "Your dates"}</h2>

          {step === 1 && (
            <div className="mt-6">
              <ul className="space-y-2">
                {cars.map((c) => (
                  <li key={c.slug}>
                    <button type="button" onClick={() => pick(c.slug)}
                      className="flex w-full items-center gap-3 rounded-2xl bg-foreground/[0.04] p-2 pr-4 text-left ring-1 ring-inset ring-foreground/10 transition hover:ring-foreground/30">
                      {c.image
                        ? <Image src={c.image} alt="" width={160} height={104} sizes="80px" className="h-[52px] w-20 shrink-0 rounded-xl object-cover" />
                        : <span className="h-[52px] w-20 shrink-0 rounded-xl bg-foreground/10" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{c.name}</span>
                        <span className="block text-sm text-foreground-muted">From {aed(c.pricing.daily)} a day</span>
                      </span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-foreground-subtle" strokeWidth={1.5} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-5">
                <button type="button" onClick={() => setShowTypes((v) => !v)} className="text-sm font-medium text-foreground-muted underline underline-offset-4 hover:text-foreground">
                  Not sure which car? Pick a type
                </button>
                {showTypes && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {TYPES.filter((t) => cars.some(t.match)).map((t) => (
                      <button key={t.id} type="button" onClick={() => pick(`type:${t.id}`)} className={chip(false)}>{t.label}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <>
              <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-foreground/[0.04] p-3 pl-4 ring-1 ring-inset ring-foreground/10">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{carLabel}</span>
                  {car && <span className="block text-sm text-foreground-muted">{type ? "From " : ""}{aed(car.pricing.daily)} a day</span>}
                </span>
                <button type="button" onClick={() => setStep(1)} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-foreground-muted hover:text-foreground">
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden /> Change
                </button>
              </div>

              <div className="mt-6">
                <span className={label}><CalendarDays className="h-3.5 w-3.5" strokeWidth={1.5} />Pick up and return</span>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block text-xs text-foreground-subtle">Pick up</span>
                    <input type="date" min={today} value={from} onChange={(e) => onFrom(e.target.value)} className={cn(field, "px-3")} required />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs text-foreground-subtle">Return</span>
                    <input type="date" min={from ? addDays(from, 1) : addDays(today, 1)} value={to} onChange={(e) => onTo(e.target.value)} className={cn(field, "px-3")} required />
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {QUICK.map((q) => <button key={q.id} type="button" onClick={() => quick(q.days)} className={chip(days === q.days)}>{q.label}</button>)}
                </div>
              </div>

              <div className="mt-5">
                {showLoc ? (
                  <label className="block">
                    <span className={label}><MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />Deliver to (optional)</span>
                    <input list="dd-areas" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Hotel, area or the airport" className={field} />
                    <datalist id="dd-areas">{AREAS.map((a) => <option key={a} value={a} />)}</datalist>
                  </label>
                ) : (
                  <button type="button" onClick={() => setShowLoc(true)} className="text-sm font-medium text-foreground-muted underline underline-offset-4 hover:text-foreground">
                    Add a delivery place
                  </button>
                )}
              </div>

              {est && (
                <div className="mt-6 flex items-end justify-between gap-4 rounded-2xl bg-foreground/[0.04] p-4 ring-1 ring-inset ring-foreground/10">
                  <div className="text-sm text-foreground-muted">
                    {est.days} {est.days === 1 ? "day" : "days"}{type ? "" : ` × ${aed(est.perDay)}`}
                    {!type && est.savedVsDaily > 0 && <span className="block text-success">You save {aed(est.savedVsDaily)}</span>}
                    {type && <span className="block">We suggest the right car on WhatsApp</span>}
                    <span className="block">Delivery in Dubai free</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] uppercase tracking-[0.18em] text-foreground-subtle">{type ? "From" : "Estimate"}</span>
                    <span className="font-display text-2xl font-bold">{aed(est.total)}</span>
                  </div>
                </div>
              )}

              <button type="submit" disabled={!est}
                className="pill-cta group mt-6 w-full justify-between bg-[oklch(0.55_0.17_142)] text-white shadow-[0_10px_40px_-12px_oklch(0.55_0.17_142/0.7)] hover:bg-[oklch(0.5_0.17_142)] disabled:opacity-50">
                <span>{est ? "Send on WhatsApp" : "Pick your dates"}</span>
                <span className="pill-icon bg-white/15"><FaWhatsapp className="h-[18px] w-[18px]" /></span>
              </button>
              <p className="mt-3 text-center text-xs text-foreground-subtle">Opens WhatsApp with your car and dates written. Nothing is booked until we confirm.</p>
              <a
                href={waHref({ src: "booking_chat", car: carLabel })}
                data-src="booking_chat"
                target="_blank"
                rel="nofollow noopener"
                onClick={() => { trackEvent("booking_chat", { car: carLabel, source: src }); ref.current?.close(); }}
                className="mt-4 block text-center text-sm font-medium text-foreground-muted underline underline-offset-4 hover:text-foreground"
              >
                Not sure of dates? Just chat with us
              </a>
            </>
          )}
        </form>
      </div>
    </dialog>
  );
}
