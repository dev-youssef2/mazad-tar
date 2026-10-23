/**
 * Hand-written Database types aligned with Phase 2B migrations.
 * Replace with `supabase gen types` after linking a project.
 */

export type SellerType = "individual" | "dealer" | "company";
export type AccountStatus = "active" | "suspended";
export type VehicleStatus =
  | "draft"
  | "pending_review"
  | "rejected"
  | "approved"
  | "ready_for_auction"
  | "scheduled"
  | "in_auction"
  | "auction_ended"
  | "sold"
  | "unsold"
  | "archived"
  | "withdrawn";
export type VehicleCondition = "excellent" | "good" | "fair" | "salvage";
export type MediaType = "image" | "video";
export type DocType = "ownership" | "inspection" | "registration" | "other";
export type AuctionSessionStatus =
  | "scheduled"
  | "live"
  | "paused"
  | "waiting_seller_approval"
  | "waiting_admin_price_approval"
  | "waiting_initial_payment"
  | "waiting_remaining_payment"
  | "waiting_ownership_transfer"
  | "ready_for_delivery"
  | "completed"
  | "auction_failed"
  | "cancelled";
export type ParticipationStatus =
  | "reserved"
  | "waiting_seller_approval"
  | "waiting_payment"
  | "waiting_ownership_transfer"
  | "captured"
  | "completed"
  | "refund_available"
  | "refund_requested"
  | "refunded"
  | "forfeited";
export type WalletTxType =
  | "topup"
  | "reserve"
  | "release"
  | "convert"
  | "forfeit"
  | "admin_adjust"
  | "refund";
export type BidStatus = "accepted" | "rejected" | "outbid" | "winning";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          phone: string | null;
          is_buyer: boolean;
          is_seller: boolean;
          seller_type: SellerType | null;
          business_name: string | null;
          city: string | null;
          commercial_register: string | null;
          is_admin: boolean;
          status: AccountStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string;
          phone?: string | null;
          is_buyer?: boolean;
          is_seller?: boolean;
          seller_type?: SellerType | null;
          business_name?: string | null;
          city?: string | null;
          commercial_register?: string | null;
          is_admin?: boolean;
          status?: AccountStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      wallets: {
        Row: {
          user_id: string;
          total_balance: number;
          available_balance: number;
          reserved_balance: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          total_balance?: number;
          available_balance?: number;
          reserved_balance?: number;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["wallets"]["Insert"]>;
        Relationships: [];
      };
      wallet_transactions: {
        Row: {
          id: string;
          user_id: string;
          type: WalletTxType;
          amount: number;
          available_after: number;
          reserved_after: number;
          total_after: number;
          reference_type: string | null;
          reference_id: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: WalletTxType;
          amount: number;
          available_after: number;
          reserved_after: number;
          total_after: number;
          reference_type?: string | null;
          reference_id?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["wallet_transactions"]["Insert"]
        >;
        Relationships: [];
      };
      vehicles: {
        Row: {
          id: string;
          seller_id: string;
          title: string;
          make: string;
          model: string;
          year: number;
          mileage_km: number;
          city: string;
          condition: VehicleCondition;
          description: string;
          description_ar: string;
          description_en: string;
          trim: string;
          color: string;
          vin: string;
          plate_number: string | null;
          transmission: string;
          fuel_type: string;
          engine: string;
          drive_type: string;
          body_type: string;
          exterior_color: string;
          interior_color: string;
          odometer_value: number;
          odometer_unit: string;
          engine_size: number | null;
          engine_size_unit: string;
          engine_power_hp: number | null;
          cylinders: number | null;
          doors: number | null;
          seats: number | null;
          regional_specs: string;
          keys_count: number | null;
          owners_count: number | null;
          service_history: string;
          accident_history: string;
          paint_status: string;
          chassis_status: string;
          engine_status: string;
          gearbox_status: string;
          has_warranty: boolean;
          warranty_details: string;
          registration_expiry: string | null;
          features: string[];
          import_status: string;
          rejection_reason: string | null;
          status: VehicleStatus;
          auction_count: number;
          reauction_eligible: boolean;
          free_reauction_count: number;
          free_reauctions_used: number;
          unsold_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          seller_id: string;
          title: string;
          make: string;
          model: string;
          year: number;
          mileage_km?: number;
          city?: string;
          condition?: VehicleCondition;
          description?: string;
          description_ar?: string;
          description_en?: string;
          trim?: string;
          color?: string;
          vin?: string;
          plate_number?: string | null;
          transmission?: string;
          fuel_type?: string;
          engine?: string;
          drive_type?: string;
          body_type?: string;
          exterior_color?: string;
          interior_color?: string;
          odometer_value?: number;
          odometer_unit?: string;
          engine_size?: number | null;
          engine_size_unit?: string;
          engine_power_hp?: number | null;
          cylinders?: number | null;
          doors?: number | null;
          seats?: number | null;
          regional_specs?: string;
          keys_count?: number | null;
          owners_count?: number | null;
          service_history?: string;
          accident_history?: string;
          paint_status?: string;
          chassis_status?: string;
          engine_status?: string;
          gearbox_status?: string;
          has_warranty?: boolean;
          warranty_details?: string;
          registration_expiry?: string | null;
          features?: string[];
          import_status?: string;
          rejection_reason?: string | null;
          status?: VehicleStatus;
          auction_count?: number;
          reauction_eligible?: boolean;
          free_reauction_count?: number;
          free_reauctions_used?: number;
          unsold_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["vehicles"]["Insert"]>;
        Relationships: [];
      };
      vehicle_media: {
        Row: {
          id: string;
          vehicle_id: string;
          url: string;
          sort_order: number;
          is_cover: boolean;
          media_type: MediaType;
          media_category: "exterior" | "interior" | "engine" | "other";
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          url: string;
          sort_order?: number;
          is_cover?: boolean;
          media_type?: MediaType;
          media_category?: "exterior" | "interior" | "engine" | "other";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["vehicle_media"]["Insert"]>;
        Relationships: [];
      };
      vehicle_documents: {
        Row: {
          id: string;
          vehicle_id: string;
          uploaded_by: string;
          doc_type: DocType;
          url: string;
          file_name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          uploaded_by: string;
          doc_type?: DocType;
          url: string;
          file_name?: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["vehicle_documents"]["Insert"]
        >;
        Relationships: [];
      };
      auction_sessions: {
        Row: {
          id: string;
          vehicle_id: string;
          status: AuctionSessionStatus;
          starts_at: string;
          ends_at: string;
          starting_bid: number;
          current_bid: number;
          min_increment: number;
          reservation_amount: number;
          participant_count: number;
          extension_window_seconds: number;
          extension_seconds: number;
          max_extensions: number;
          extension_count: number;
          seller_decision_due_at: string | null;
          highest_bidder_id: string | null;
          highest_bid_amount: number | null;
          winner_user_id: string | null;
          bid_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          status?: AuctionSessionStatus;
          starts_at: string;
          ends_at: string;
          starting_bid: number;
          current_bid?: number;
          min_increment?: number;
          reservation_amount?: number;
          participant_count?: number;
          extension_window_seconds?: number;
          extension_seconds?: number;
          max_extensions?: number;
          extension_count?: number;
          seller_decision_due_at?: string | null;
          highest_bidder_id?: string | null;
          highest_bid_amount?: number | null;
          winner_user_id?: string | null;
          bid_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["auction_sessions"]["Insert"]
        >;
        Relationships: [];
      };
      auction_participations: {
        Row: {
          id: string;
          user_id: string;
          auction_session_id: string;
          reserved_amount: number;
          status: ParticipationStatus;
          reserved_at: string;
          released_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          auction_session_id: string;
          reserved_amount: number;
          status?: ParticipationStatus;
          reserved_at?: string;
          released_at?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["auction_participations"]["Insert"]
        >;
        Relationships: [];
      };
      bids: {
        Row: {
          id: string;
          auction_session_id: string;
          bidder_id: string;
          amount: number;
          status: BidStatus;
          idempotency_key: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          auction_session_id: string;
          bidder_id: string;
          amount: number;
          status?: BidStatus;
          idempotency_key?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["bids"]["Insert"]>;
        Relationships: [];
      };
      favorites: {
        Row: {
          user_id: string;
          vehicle_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          vehicle_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["favorites"]["Insert"]>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          link_path: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          title: string;
          body?: string;
          link_path?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>;
        Relationships: [];
      };
      admin_review_logs: {
        Row: {
          id: string;
          vehicle_id: string;
          admin_id: string;
          action: string;
          note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          vehicle_id: string;
          admin_id: string;
          action: string;
          note?: string;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["admin_review_logs"]["Insert"]
        >;
        Relationships: [];
      };
    };
    Views: {
      platform_constants: {
        Row: {
          min_reservation_per_auction_sar: number;
          currency: string;
        };
      };
    };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      join_auction_session: {
        Args: { p_session_id: string };
        Returns: Database["public"]["Tables"]["auction_participations"]["Row"];
      };
      release_auction_participation: {
        Args: { p_participation_id: string };
        Returns: Database["public"]["Tables"]["auction_participations"]["Row"];
      };
    };
    Enums: {
      seller_type: SellerType;
      account_status: AccountStatus;
      vehicle_status: VehicleStatus;
      vehicle_condition: VehicleCondition;
      media_type: MediaType;
      doc_type: DocType;
      auction_session_status: AuctionSessionStatus;
      participation_status: ParticipationStatus;
      wallet_tx_type: WalletTxType;
      bid_status: BidStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type InsertTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type UpdateTables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

export type Profile = Tables<"profiles">;
export type Wallet = Tables<"wallets">;
export type AuctionSession = Tables<"auction_sessions">;
export type AuctionParticipation = Tables<"auction_participations">;
export type Vehicle = Tables<"vehicles">;
export type Bid = Tables<"bids">;
export type Notification = Tables<"notifications">;
