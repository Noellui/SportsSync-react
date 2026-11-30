import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck } from 'lucide-react';
import { api } from '../../data/api/client';
import type { ApiBooking } from '../../data/api/types';
import { useAuthStore } from '../../data/store/authStore';
import { formatDateLong, formatTime, inr } from '../../core/utils/format';
import { PrimaryButton } from '../../core/components/PrimaryButton';
import { GlassCard } from '../../core/components/GlassCard';

export function PaymentSuccessPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const userId = useAuthStore((state) => state.user?.user_id);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['verifiedBooking', bookingId], enabled: !!bookingId,
    queryFn: () => api<{ booking: ApiBooking }>(`/bookings/${encodeURIComponent(bookingId!)}`),
    refetchInterval: (query) => query.state.data?.booking.booking_status === 'pending' ? 5000 : false,
  });
  const booking = data?.booking;
  const myPayment = booking?.contributions.find((item) => item.user_id === userId);
  const paid = myPayment?.contribution_status === 'paid';
  const slot = booking?.slots[0];

  return <div className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center gap-5 px-5 text-center">
    <CalendarCheck size={56} className={paid ? 'text-primary' : 'text-muted'} aria-hidden />
    <h1 className="font-display text-3xl font-bold text-text">
      {isLoading ? 'Checking payment…' : booking?.booking_status === 'confirmed' ? 'Booking confirmed!' : paid ? 'Your share is paid' : 'Payment status pending'}
    </h1>
    {error && <p role="alert" className="text-danger">Could not check the booking. <button className="underline" onClick={() => refetch()}>Retry</button></p>}
    {booking && <>
      <p className="text-sm text-muted">{booking.booking_status === 'pending' && paid ? 'Your team members must pay their shares before the hold expires.' : booking.booking_status === 'confirmed' ? 'The server confirmed all required payments.' : 'Check My bookings for the latest status.'}</p>
      <GlassCard className="w-full space-y-3 text-left">
        <p className="text-xs text-muted">Booking ID: {booking.booking_id}</p>
        {slot && <p className="font-semibold text-text">{formatDateLong(slot.slot_date)} · {formatTime(slot.start_time)} – {formatTime(booking.slots.at(-1)?.end_time ?? slot.end_time)}</p>}
        <p className="text-sm text-muted">Total: {inr(booking.amount_paise / 100)}</p>
        <p className="text-sm text-muted">Your payment: {myPayment ? inr(myPayment.amount_paise / 100) : '—'} · {myPayment?.contribution_status ?? 'unknown'}</p>
        <p className="text-sm font-semibold capitalize text-text">Booking: {booking.booking_status}</p>
      </GlassCard>
    </>}
    <Link to="/home/bookings"><PrimaryButton>My bookings</PrimaryButton></Link>
  </div>;
}
