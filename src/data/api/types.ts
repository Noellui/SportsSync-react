export interface ApiSlot {
  slot_id: string;
  turf_id: string;
  sport_id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  price_paise: number;
  slot_status: 'available' | 'booked' | 'blocked';
}

export interface ApiTurf {
  turf_id: string;
  owner_user_id: string;
  turf_name: string;
  description: string;
  address: string;
  city: string;
  opening_time: string;
  closing_time: string;
  turf_status: 'active' | 'inactive';
  sport_ids: string[];
  min_price_paise?: number;
}

export interface ApiContribution {
  contribution_id: string;
  user_id: string;
  amount_paise: number;
  contribution_status: 'unpaid' | 'paid' | 'refund_due' | 'refunded';
}

export interface ApiBooking {
  booking_id: string;
  player_user_id: string;
  created_at: string;
  cancellation_reason: string | null;
  booking_status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  team_id: string | null;
  amount_paise: number;
  slots: ApiSlot[];
  contributions: ApiContribution[];
  hold_expires_at: string | null;
}

export interface ApiTeam {
  team_id: string;
  team_name: string;
  sport_id: string;
  members: { user_id: string; full_name: string; member_role: 'captain' | 'member' }[];
}
