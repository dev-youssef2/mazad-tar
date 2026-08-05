import type { MarketplaceFilters } from "@/domain/marketplace";

export const MARKETPLACE_STORAGE = {
  favorites: "mazad-tar:watchlist:v1",
  compare: "mazad-tar:compare:v1",
  recentVehicles: "mazad-tar:recent-vehicles:v1",
  recentSearches: "mazad-tar:recent-searches:v1",
  savedFilters: "mazad-tar:saved-filters:v1",
} as const;

export type SavedMarketplaceFilter = {
  id: string;
  name: string;
  filters: MarketplaceFilters;
  createdAt: string;
};

export function readStoredList(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch { return []; }
}

export function writeStoredList(key: string, values: string[], max = 30) {
  window.localStorage.setItem(key, JSON.stringify([...new Set(values)].slice(0, max)));
  window.dispatchEvent(new CustomEvent("marketplace-storage", { detail: { key } }));
}

export function toggleStoredId(key: string, id: string, max = 30) {
  const values = readStoredList(key);
  const active = values.includes(id);
  writeStoredList(key, active ? values.filter((value) => value !== id) : [id, ...values], max);
  return !active;
}

export function pushRecent(key: string, value: string, max = 8) {
  writeStoredList(key, [value, ...readStoredList(key).filter((item) => item !== value)], max);
}

export function readSavedFilters(): SavedMarketplaceFilter[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MARKETPLACE_STORAGE.savedFilters) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export function saveMarketplaceFilter(filters: MarketplaceFilters) {
  const existing = readSavedFilters();
  const meaningful = [filters.make, filters.model, filters.city, filters.query].filter(Boolean).join(" · ");
  const entry: SavedMarketplaceFilter = {
    id: crypto.randomUUID(), name: meaningful || `فلتر ${existing.length + 1}`, filters: { ...filters, page: 1 }, createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(MARKETPLACE_STORAGE.savedFilters, JSON.stringify([entry, ...existing].slice(0, 8)));
  return entry;
}
