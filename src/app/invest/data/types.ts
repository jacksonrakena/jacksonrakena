// Shape of a published portfolio snapshot (src/app/invest/data/outputs/*.json), written by ./process.mts.
// Everything in here is safe to publish: percentages, names, tickers and dates only.
// Never add dollar amounts, unit counts, prices or account identifiers.

export type Category = "brokerage" | "super" | "rsu" | "cash";

export interface Holding {
  id: string;
  name: string;
  ticker: string | null;
  platform: string;
  category: Category;
  /** Can't be sold or withdrawn today (super preservation, unvested RSUs). */
  restricted: boolean;
  /** Not owned yet: only becomes an asset when it vests. */
  unvested: boolean;
  /** Share of everything, including unvested RSUs. */
  pctOfTotal: number;
  /** Share of assets actually owned today (excludes unvested RSUs); null for unvested rows. */
  pctOfOwned: number | null;
}

export interface CategorySummary {
  category: Category;
  label: string;
  access: string;
  pctOfTotal: number;
  pctOfOwned: number | null;
}

export interface SourceInfo {
  platform: string;
  asAt: string; // YYYY-MM-DD
}

export type Region = "us" | "au" | "jp" | "row";

export interface RegionSlice {
  region: Region;
  label: string;
  /** Share of the brokerage section, looked through to each ETF's country weights. */
  pct: number;
}

export interface RegionSource {
  ticker: string;
  asAt: string;
  url: string;
}

export interface Snapshot {
  date: string; // YYYY-MM-DD, latest as-at date across sources
  sources: SourceInfo[];
  categories: CategorySummary[];
  holdings: Holding[];
  brokerageRegions: { slices: RegionSlice[]; sources: RegionSource[] } | null;
}
