import { Header, Footer } from "@/components/layout";
import { StickyLeadBar } from "@/components/features";
import { BookingDialog, type BookingCar } from "@/components/booking";
import { getAllCarsAsync } from "@/data/cars";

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
  const cars: BookingCar[] = (await getAllCarsAsync())
    .filter((c) => c.isAvailable !== false)
    .map((c) => ({
      slug: c.slug, name: c.name, brand: c.brand, category: c.category, seats: c.specs.seats,
      image: (c.images.find((i) => i.isPrimary) ?? c.images[0])?.src,
      pricing: c.pricing,
    }));
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: QUEUE_EARLY_BOOK }} />
      <Header />
      <main className="min-h-screen pb-16 lg:pb-0">{children}</main>
      <Footer />
      <StickyLeadBar />
      <BookingDialog cars={cars} />
    </>
  );
}
