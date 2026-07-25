export const MAX_VEHICLE_IMAGES = 12;
export const MIN_VEHICLE_IMAGES = 3;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ACCEPTED_DOC_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export const TRANSMISSION_OPTIONS = [
  "automatic",
  "manual",
  "cvt",
] as const;

export const FUEL_OPTIONS = [
  "petrol",
  "diesel",
  "hybrid",
  "electric",
] as const;

export const DRIVE_OPTIONS = ["fwd", "rwd", "awd", "4wd"] as const;

export const CONDITION_OPTIONS = [
  "excellent",
  "good",
  "fair",
  "salvage",
] as const;

export const REQUIRED_DOC_TYPES = [
  "registration",
  "inspection",
  "ownership",
] as const;

export type RequiredDocType = (typeof REQUIRED_DOC_TYPES)[number];
