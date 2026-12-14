import { Header, Footer } from "@/components/layout";
import { StickyLeadBar } from "@/components/features";
import { BookingDialog, type BookingCar } from "@/components/booking";
import { getAllCarsAsync, getBrandDisplayName } from "@/data/cars";
import { FleetNavProvider, type FleetNavData } from "@/components/layout/FleetNav";

/**
 * Taps on a [data-book] button before the booking sheet has hydrated used to do nothing (rage clicks on
 * "Book your car", Dec 2026). This queues the last one; BookingDialog opens it as soon as it mounts.
 */
const QUEUE_EARLY_BOOK = `document.addEventListener("click",function(e){if(window.__ddBook===null)return;var t=e.target,el=t&&t.closest&&t.closest("[data-book]");if(!el)return;e.preventDefault();var d=el.dataset;window.__ddBook={car:d.car,from:d.from,to:d.to,src:d.src};},true);`;

export default async function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Live Sanity prices for the booking sheet (the bundled snapshot is only a fallback inside getAllCarsAsync).
  const fleet = await getAllCarsAsync();
  const cars: BookingCar[] = fleet
    .filter((c) => c.isAvailable !== false)
    .map((c) => ({
      slug: c.slug, name: c.name, brand: c.brand, category: c.category, seats: c.specs.seats,
      image: (c.images.find((i) => i.isPrimary) ?? c.images[0])?.src,
      pricing: c.pricing,
    }));
  // Menu counts, from the same live list, so the menu needs no fleet data in the browser.
  const brandCount = new Map<string, { id: string; name: string; count: number }>();
  const bodyTypes: Record<string, number> = {};
  for (const c of fleet) {
    const b = brandCount.get(c.brand) ?? { id: c.brand, name: c.brandName ?? getBrandDisplayName(c.brand), count: 0 };
    b.count++; brandCount.set(c.brand, b);
    bodyTypes[c.category] = (bodyTypes[c.category] || 0) + 1;
  }
  const nav: FleetNavData = { brands: [...brandCount.values()].sort((a, b) => b.count - a.count), bodyTypes };
  return (
    <FleetNavProvider value={nav}>
      <script dangerouslySetInnerHTML={{ __html: QUEUE_EARLY_BOOK }} />
      <Header />
      <main className="min-h-screen pb-16 lg:pb-0">{children}</main>
      <Footer />
      <StickyLeadBar />
      <BookingDialog cars={cars} />
    </FleetNavProvider>
  );
}
