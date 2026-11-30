import type { BookingWithDetails } from '../repositories/bookingRepository';
import type { ApiBooking, ApiTurf } from './types';

export function adaptBooking(booking: ApiBooking, turfs: ApiTurf[], sports: { sport_id: string; sport_name: string }[]): BookingWithDetails {
  const slots = booking.slots.map((slot) => ({ ...slot, price: slot.price_paise / 100 }));
  const first = slots[0];
  const participants = booking.contributions.map((item) => item.user_id);
  const paid = booking.contributions.filter((item) => item.contribution_status === 'paid').map((item) => item.user_id);
  return {
    booking_id: booking.booking_id,
    player_id: booking.player_user_id,
    team_id: booking.team_id ?? undefined,
    participant_user_ids: participants,
    paid_user_ids: paid,
    slot_id: first?.slot_id ?? '',
    slot_ids: slots.map((slot) => slot.slot_id),
    slots,
    booking_date: booking.created_at.slice(0, 10),
    booking_amount: booking.amount_paise / 100,
    booking_status: booking.booking_status,
    cancellation_reason: booking.cancellation_reason,
    player_count: participants.length,
    per_player_amount: participants.length ? Math.ceil(booking.amount_paise / participants.length) / 100 : 0,
    shares_paid: paid.length,
    collection_mode: booking.team_id ? 'share' : 'full',
    hold_expires_at: booking.hold_expires_at,
    turf_name: turfs.find((item) => item.turf_id === first?.turf_id)?.turf_name,
    sport_name: sports.find((item) => item.sport_id === first?.sport_id)?.sport_name,
  };
}
