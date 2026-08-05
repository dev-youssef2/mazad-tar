export const PRESENTATION_ACCOUNT = {
  id: "abu-sultan-presentation-account",
  email: "demo@mazadtar.sa",
  password: "Mazad@2026",
  name: "أبو سلطان",
} as const;

export const PRESENTATION_COOKIE = "mazadtar_presentation_session";
export const PRESENTATION_COOKIE_VALUE = "active";
export const PRESENTATION_STORAGE_KEY = "mazadtar:account-session";

export function isPresentationSession(value?: string | null) {
  return value === PRESENTATION_COOKIE_VALUE;
}
