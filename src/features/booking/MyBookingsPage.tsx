import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { api, jsonBody } from '../../data/api/client';
import { payContribution } from '../../data/api/paymentFlow';
import type { ApiBooking } from '../../data/api/types';
import { useAuthStore } from '../../data/store/authStore';
import { formatDateLong, formatTime, inr } from '../../core/utils/format';
import { SectionHeader } from '../../core/components/SectionHeader';
import { PrimaryButton } from '../../core/components/PrimaryButton';
import { GlassCard } from '../../core/components/GlassCard';

type Filter = 'upcoming' | 'completed' | 'cancelled';

export function MyBookingsPage() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>('upcoming');
  const [selectedId, setSelectedId] = useState<string | null>(new URLSearchParams(location.search).get('bookingId'));
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['apiMyBookings', user?.user_id], enabled: !!user,
    queryFn: () => api<{ bookings: ApiBooking[] }>('/bookings'),
    refetchInterval: 15000,
  });
  const bookings = data?.bookings ?? [];
  const visible = bookings.filter((booking) => filter === 'upcoming'
    ? booking.booking_status === 'pending' || booking.booking_status === 'confirmed'
    : booking.booking_status === filter);

  const pay = async (booking: ApiBooking) => {
    if (!user) return;
    setBusy(true);
    setErrorMessage('');
    try {
      await payContribution(booking, user, (message) => { setErrorMessage(message); toast.error(message); });
      await qc.invalidateQueries({ queryKey: ['apiMyBookings'] });
      toast.success('Your payment was verified');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Payment failed';
      setErrorMessage(message);
      toast.error(message);
    } finally { setBusy(false); }
  };

  const cancel = async (booking: ApiBooking) => {
    setBusy(true);
    setErrorMessage('');
    try {
      await api(`/bookings/${encodeURIComponent(booking.booking_id)}/cancel`, {
        method: 'POST', ...jsonBody({ reason: 'Cancelled by player' }),
      });
      await qc.invalidateQueries({ queryKey: ['apiMyBookings'] });
      setSelectedId(null);
      toast.success('Booking cancelled. Any eligible refund is pending gateway processing.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not cancel booking';
      setErrorMessage(message);
      toast.error(message);
    } finally { setBusy(false); }
  };

  return <div className="space-y-5 pb-8">
    <SectionHeader title="My bookings" />
    <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface/70 p-1" role="tablist" aria-label="Booking status">
      {(['upcoming', 'completed', 'cancelled'] as const).map((item) =>
        <button key={item} role="tab" aria-selected={filter === item} onClick={() => { setFilter(item); setSelectedId(null); }}
          className={`min-h-10 rounded-xl px-2 text-xs font-semibold capitalize ${filter === item ? 'bg-primary text-on-primary' : 'text-muted'}`}>{item}</button>)}
    </div>
    {isLoading && <p className="text-muted">Loading bookings…</p>}
    {error && <p role="alert" className="text-danger">{error.message} <button className="underline" onClick={() => refetch()}>Retry</button></p>}
    {!isLoading && !error && visible.length === 0 && <GlassCard className="space-y-3 text-center">
      <CalendarCheck className="mx-auto text-primary" size={36} />
      <p className="text-muted">No {filter} bookings yet.</p>
      <Link to="/home/turfs"><PrimaryButton>Browse slots</PrimaryButton></Link>
    </GlassCard>}
    <div className="space-y-3">{visible.map((booking) => {
      const slot = booking.slots[0];
      const own = booking.contributions.find((item) => item.user_id === user?.user_id);
      return <GlassCard key={booking.booking_id} className="space-y-3">
        <button className="w-full text-left" onClick={() => setSelectedId(selectedId === booking.booking_id ? null : booking.booking_id)}>
          <div className="flex items-center justify-between gap-3"><span className="font-display font-semibold text-text">{slot ? formatDateLong(slot.slot_date) : 'Booking'}</span><span className="text-xs font-bold uppercase text-primary">{booking.booking_status}</span></div>
          <p className="mt-1 text-sm text-muted">{slot ? `${formatTime(slot.start_time)} – ${formatTime(booking.slots.at(-1)?.end_time ?? slot.end_time)}` : ''} · {inr(booking.amount_paise / 100)}</p>
          <p className="mt-1 text-xs text-muted">Your share: {own ? inr(own.amount_paise / 100) : '—'} · {own?.contribution_status ?? '—'}</p>
        </button>
        {selectedId === booking.booking_id && <div className="space-y-3 border-t border-line pt-3">
          <p className="break-all font-mono text-xs text-muted">{booking.booking_id}</p>
          {booking.team_id && <p className="text-sm text-muted">{booking.contributions.filter((item) => item.contribution_status === 'paid').length} of {booking.contributions.length} members paid</p>}
          {booking.contributions.some((item) => item.contribution_status === 'refund_due') && <p className="text-sm text-muted">Refund due; awaiting gateway processing.</p>}
          {booking.booking_status === 'pending' && own?.contribution_status === 'unpaid' && <PrimaryButton full loading={busy} onClick={() => pay(booking)}>Pay {inr(own.amount_paise / 100)} with Razorpay</PrimaryButton>}
          {(booking.booking_status === 'pending' || booking.booking_status === 'confirmed') && <PrimaryButton full variant="danger" loading={busy} onClick={() => cancel(booking)}>Cancel booking</PrimaryButton>}
          {slot && <Link className="flex items-center gap-2 text-sm text-primary" to={`/home/turf/${slot.turf_id}`}><MapPin size={15} /> View venue</Link>}
        </div>}
      </GlassCard>;
    })}</div>
    {errorMessage && <p role="alert" className="text-sm text-danger">{errorMessage}</p>}
  </div>;
}
