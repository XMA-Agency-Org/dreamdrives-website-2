/** The slim car the booking sheet needs: sent from the server layout (live Sanity prices), not the bundled snapshot. */
export interface BookingCar {
  slug: string;
  name: string;
  brand: string;
  category: string;
  seats: number;
  image?: string;
  pricing: { daily: number; weekly: number; monthly: number; deposit: number; currency: "AED" };
}
