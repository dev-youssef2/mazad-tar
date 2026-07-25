export type Locale = "ar" | "en";

export type UserRole =
  | "guest"
  | "individual"
  | "dealer"
  | "company"
  | "admin";

export type AuctionStatus = "live" | "upcoming" | "ended" | "draft";

export type VehicleCondition = "excellent" | "good" | "fair" | "salvage";

export type VehicleSubmissionStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "rejected"
  | "in_auction"
  | "sold";

export interface Vehicle {
  id: string;
  title: string;
  make: string;
  model: string;
  year: number;
  mileageKm: number;
  city: string;
  condition: VehicleCondition;
  imageUrl: string;
  description: string;
  ownerType: "individual" | "dealer" | "company";
  ownerName: string;
  status: VehicleSubmissionStatus;
}

export interface Auction {
  id: string;
  vehicle: Vehicle;
  status: AuctionStatus;
  startAt: string;
  endAt: string;
  startingBid: number;
  currentBid: number;
  bidCount: number;
  depositRequired: number;
  viewers: number;
}

export interface Bid {
  id: string;
  auctionId: string;
  amount: number;
  bidderName: string;
  createdAt: string;
}

export interface WalletSnapshot {
  balance: number;
  heldDeposit: number;
  currency: "SAR";
}
