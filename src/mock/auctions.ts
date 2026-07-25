import type { Auction, Bid } from "@/types";
import { mockVehicles } from "./vehicles";

export const mockAuctions: Auction[] = [
  {
    id: "a-live-1",
    vehicle: mockVehicles[0],
    status: "live",
    startAt: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
    endAt: new Date(Date.now() + 1000 * 60 * 85).toISOString(),
    startingBid: 45000,
    currentBid: 61200,
    bidCount: 18,
    depositRequired: 2500,
    viewers: 142,
  },
  {
    id: "a-live-2",
    vehicle: mockVehicles[1],
    status: "live",
    startAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    endAt: new Date(Date.now() + 1000 * 60 * 50).toISOString(),
    startingBid: 38000,
    currentBid: 42100,
    bidCount: 9,
    depositRequired: 2000,
    viewers: 88,
  },
  {
    id: "a-up-1",
    vehicle: mockVehicles[2],
    status: "upcoming",
    startAt: new Date(Date.now() + 1000 * 60 * 60 * 6).toISOString(),
    endAt: new Date(Date.now() + 1000 * 60 * 60 * 30).toISOString(),
    startingBid: 95000,
    currentBid: 95000,
    bidCount: 0,
    depositRequired: 5000,
    viewers: 0,
  },
  {
    id: "a-ended-1",
    vehicle: {
      ...mockVehicles[0],
      id: "v-ended",
      title: "كيا K5 2018",
      make: "Kia",
      model: "K5",
      year: 2018,
    },
    status: "ended",
    startAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    endAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    startingBid: 22000,
    currentBid: 28750,
    bidCount: 24,
    depositRequired: 1500,
    viewers: 0,
  },
];

export const mockBids: Bid[] = [
  {
    id: "b-1",
    auctionId: "a-live-1",
    amount: 61200,
    bidderName: "مزايد ***12",
    createdAt: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
  },
  {
    id: "b-2",
    auctionId: "a-live-1",
    amount: 60000,
    bidderName: "مزايد ***08",
    createdAt: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
  },
  {
    id: "b-3",
    auctionId: "a-live-1",
    amount: 58000,
    bidderName: "مزايد ***33",
    createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
  },
];

export function getAuctionById(id: string) {
  return mockAuctions.find((a) => a.id === id);
}
