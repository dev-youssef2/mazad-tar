import type { AuctionSessionStatus, ParticipationStatus, SellerType, VehicleCondition } from "@/types/database";

export type AuctionRoomBid = {
  id: string;
  amount: number;
  created_at: string;
  bidder_label: string;
  is_mine: boolean;
};

export type AuctionRoom = {
  session: {
    id: string;
    vehicle_id: string;
    status: AuctionSessionStatus;
    starts_at: string;
    ends_at: string;
    starting_bid: number;
    current_bid: number;
    min_increment: number;
    reservation_amount: number;
    bid_count: number;
    participant_count: number;
    highest_bidder_id: string | null;
    highest_bidder_label: string | null;
    extension_count: number;
    max_extensions: number;
    reserve_met: boolean;
    seller_decision_due_at: string | null;
    server_time: string;
  };
  vehicle: {
    id: string;
    title: string;
    make: string;
    model: string;
    year: number;
    mileage_km: number;
    city: string;
    condition: VehicleCondition;
    description_ar: string;
    description_en: string;
    body_type: string;
    exterior_color: string;
    interior_color: string;
    transmission: string;
    fuel_type: string;
    engine_size: number | null;
    engine_size_unit: string;
    engine_power_hp: number | null;
    regional_specs: string;
    service_history: string;
    accident_history: string;
    paint_status: string;
    chassis_status: string;
    engine_status: string;
    gearbox_status: string;
    features: string[];
  };
  seller: { display_name: string; seller_type: SellerType | null; city: string | null };
  viewer: { is_seller: boolean; is_highest_bidder: boolean };
  media: Array<{
    id: string;
    url: string;
    is_cover: boolean;
    sort_order: number;
    category?: "exterior" | "interior" | "engine";
  }>;
  video_url?: string;
  bids: AuctionRoomBid[];
  participation: { id: string; status: ParticipationStatus; reserved_amount: number } | null;
};

export type PlaceBidResult = {
  bid_id: string;
  session_id: string;
  amount: number;
  current_bid: number;
  next_minimum_bid: number;
  bid_count: number;
  highest_bidder_id: string;
  ends_at: string;
  extended: boolean;
  extension_count: number;
  reserve_met: boolean;
  created_at: string;
};
