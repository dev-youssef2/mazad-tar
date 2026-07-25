import type { UserRole, WalletSnapshot } from "@/types";

export const mockCurrentUser = {
  id: "u-demo",
  name: "مستخدم تجريبي",
  email: "demo@mazadtar.com",
  role: "individual" as UserRole,
  city: "الرياض",
};

export const mockWallet: WalletSnapshot = {
  balance: 12500,
  heldDeposit: 2500,
  currency: "SAR",
};
