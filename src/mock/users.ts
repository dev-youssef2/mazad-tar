import type { UserRole, WalletSnapshot } from "@/types";

export const mockCurrentUser = {
  id: "u-demo",
  name: "أبو سلطان",
  email: "demo@mazadtar.sa",
  role: "individual" as UserRole,
  city: "الرياض",
};

export const mockWallet: WalletSnapshot = {
  balance: 2500,
  heldDeposit: 500,
  currency: "SAR",
};
