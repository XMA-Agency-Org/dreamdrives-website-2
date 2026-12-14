"use client";

import { createContext, useContext } from "react";

/**
 * The menu's brand and body-type counts, worked out on the server in the marketing layout.
 * Navigation and CarsDropdown used to import data/cars for these, which shipped the Sanity client and the
 * 91 KB fleet snapshot to every visitor on every page (~140 KB compressed, Dec 2026).
 */
export interface FleetNavData {
  brands: { id: string; name: string; count: number }[];
  bodyTypes: Record<string, number>;
}

const FleetNavContext = createContext<FleetNavData>({ brands: [], bodyTypes: {} });

export function FleetNavProvider({ value, children }: { value: FleetNavData; children: React.ReactNode }) {
  return <FleetNavContext.Provider value={value}>{children}</FleetNavContext.Provider>;
}

export const useFleetNav = () => useContext(FleetNavContext);
