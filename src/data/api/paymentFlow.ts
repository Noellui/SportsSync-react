import { api, jsonBody } from './client';
import { loadRazorpay, openRazorpay } from './razorpay';
import type { ApiBooking, ApiContribution } from './types';

export async function payContribution(
  booking: ApiBooking,
  user: { user_id: string; full_name: string; email: string; phone_number: string },
  onFailure: (message: string) => void,
): Promise<ApiBooking> {
  const contribution = booking.contributions.find((item) => item.user_id === user.user_id);
  if (!contribution) throw new Error('You are not a participant in this booking.');
  if (contribution.contribution_status === 'paid') return booking;
  const order = await api<{ order_id: string; key_id: string; amount_paise: number; currency: string }>(
    `/payments/contributions/${encodeURIComponent(contribution.contribution_id)}/order`, { method: 'POST' },
  );
  if (order.amount_paise !== contribution.amount_paise || order.currency !== 'INR') {
    throw new Error('The payment amount changed. Please refresh and try again.');
  }
  await loadRazorpay();
  const payment = await openRazorpay({
    key: order.key_id, order_id: order.order_id, amount: order.amount_paise,
    currency: order.currency, name: 'SportsSync', description: 'Turf booking share',
    prefill: { name: user.full_name, email: user.email, contact: user.phone_number },
  }, onFailure);
  await api<{ contribution: ApiContribution }>('/payments/verify', {
    method: 'POST', ...jsonBody(payment),
  });
  const verified = await api<{ booking: ApiBooking }>(`/bookings/${encodeURIComponent(booking.booking_id)}`);
  const paid = verified.booking.contributions.find((item) => item.user_id === user.user_id);
  if (paid?.contribution_status !== 'paid' && verified.booking.booking_status !== 'confirmed') {
    throw new Error('Payment is still being confirmed. Check My bookings before retrying.');
  }
  return verified.booking;
}
