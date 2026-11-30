import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CreditCard, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api, jsonBody } from '../../data/api/client';
import { payContribution } from '../../data/api/paymentFlow';
import type { ApiBooking, ApiSlot, ApiTeam, ApiTurf } from '../../data/api/types';
import { useAuthStore } from '../../data/store/authStore';
import { inr, formatDateLong, formatTime } from '../../core/utils/format';
import { GlassCard } from '../../core/components/GlassCard';
import { PrimaryButton } from '../../core/components/PrimaryButton';

export function CheckoutPage() {
  const { slotId } = useParams<{ slotId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const passedIds = (location.state as { slotIds?: string[] } | null)?.slotIds;
  const slotIds = passedIds?.length ? passedIds : slotId ? [slotId] : [];
  const firstId = slotIds[0];
  const first = useQuery({
    queryKey: ['apiSlot', firstId], enabled: !!firstId,
    queryFn: () => api<{ slot: ApiSlot }>(`/turfs/slots/${encodeURIComponent(firstId)}`),
  });
  const turfId = first.data?.slot.turf_id;
  const date = first.data?.slot.slot_date;
  const sportId = first.data?.slot.sport_id;
  const turf = useQuery({
    queryKey: ['apiTurf', turfId], enabled: !!turfId,
    queryFn: () => api<{ turf: ApiTurf }>(`/turfs/${encodeURIComponent(turfId!)}`),
  });
  const daySlots = useQuery({
    queryKey: ['apiSlots', turfId, date, sportId], enabled: !!turfId && !!date && !!sportId,
    queryFn: () => api<{ slots: ApiSlot[] }>(`/turfs/${encodeURIComponent(turfId!)}/slots?date=${date}&sport_id=${encodeURIComponent(sportId!)}`),
  });
  const teams = useQuery({
    queryKey: ['apiTeams', sportId], enabled: !!sportId,
    queryFn: () => api<{ teams: ApiTeam[] }>(`/teams?sport_id=${encodeURIComponent(sportId!)}`),
  });
  const requestedTeamId = new URLSearchParams(location.search).get('teamId') ?? '';
  const [teamId, setTeamId] = useState(requestedTeamId);
  const [booking, setBooking] = useState<ApiBooking | null>(null);
  const [busy, setBusy] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const selected = daySlots.data?.slots.filter((slot) => slotIds.includes(slot.slot_id)) ?? [];
  const captainTeams = teams.data?.teams.filter((team) => team.members.some((member) => member.user_id === user?.user_id && member.member_role === 'captain')) ?? [];
  const totalPaise = selected.reduce((sum, slot) => sum + slot.price_paise, 0);
  const valid = !!user && slotIds.length > 0 && selected.length === slotIds.length &&
    selected.every((slot) => slot.slot_status === 'available') && (!teamId || captainTeams.some((team) => team.team_id === teamId));
  const myContribution = booking?.contributions.find((item) => item.user_id === user?.user_id);

  const pay = async () => {
    if (!valid || !user) return;
    setBusy(true);
    setPaymentError('');
    try {
      let activeBooking = booking;
      if (!activeBooking) {
        const created = await api<{ booking: ApiBooking }>('/bookings', {
          method: 'POST', ...jsonBody({ slot_ids: slotIds, team_id: teamId || undefined }),
        });
        activeBooking = created.booking;
        setBooking(activeBooking);
      }
      if (activeBooking.contributions.find((item) => item.user_id === user.user_id)?.contribution_status === 'paid') {
        navigate(`/home/payment-success/${activeBooking.booking_id}`, { replace: true });
        return;
      }
      setBusy(false);
      const verified = await payContribution(activeBooking, user, (message) => { setPaymentError(message); toast.error(message); });
      setBusy(true);
      navigate(`/home/payment-success/${verified.booking_id}`, { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Checkout failed. Please try again.';
      setPaymentError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-36">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} aria-label="Go back" className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface"><ArrowLeft size={18} /></button>
        <h1 className="font-display text-2xl font-bold text-text">Checkout</h1>
      </div>
      {(first.isLoading || turf.isLoading || daySlots.isLoading) && <p className="text-muted">Loading booking details…</p>}
      {(first.error || turf.error || daySlots.error) && <p role="alert" className="text-danger">Could not load booking details. Please go back and select a slot again.</p>}
      {first.data && turf.data && <GlassCard className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-text">{turf.data.turf.turf_name}</h2>
        <p className="text-sm text-muted">{formatDateLong(first.data.slot.slot_date)} · {formatTime(first.data.slot.start_time)} – {formatTime(selected.at(-1)?.end_time ?? first.data.slot.end_time)}</p>
        <p className="text-sm text-muted">{turf.data.turf.address}, {turf.data.turf.city}</p>
        <div className="flex justify-between border-t border-line pt-3 font-semibold text-text"><span>Total for {slotIds.length} slot{slotIds.length === 1 ? '' : 's'}</span><span>{inr(totalPaise / 100)}</span></div>
      </GlassCard>}
      <GlassCard className="space-y-3">
        <label htmlFor="checkout-team" className="flex items-center gap-2 text-sm font-semibold text-text"><Users size={16} /> Book with a team</label>
        <select id="checkout-team" value={teamId} onChange={(event) => { setTeamId(event.target.value); setBooking(null); }} disabled={!!booking}
          className="h-11 w-full rounded-xl border border-line bg-elevated px-3 text-text">
          <option value="">Individual booking</option>
          {captainTeams.map((team) => <option key={team.team_id} value={team.team_id}>{team.team_name} ({team.members.length} members)</option>)}
        </select>
        {teamId && !captainTeams.some((team) => team.team_id === teamId) && <p role="alert" className="text-danger">You cannot book this slot for the selected team.</p>}
        {booking && <p className="text-sm text-muted">Your share: {inr((myContribution?.amount_paise ?? 0) / 100)}. Team bookings remain pending until every member pays.</p>}
      </GlassCard>
      {paymentError && <p role="alert" className="rounded-xl border border-danger/30 p-3 text-sm text-danger">{paymentError}</p>}
      <p className="text-xs text-muted">A slot is held for 10 minutes after booking. Payment is processed in Razorpay Test Mode. Confirmation appears only after the server verifies a captured payment.</p>
      <PrimaryButton size="lg" full disabled={!valid || totalPaise < 100 || busy} loading={busy} onClick={pay}>
        <CreditCard size={18} /> {booking ? `Pay ${inr((myContribution?.amount_paise ?? 0) / 100)}` : `Continue to pay ${inr(totalPaise / 100)}`}
      </PrimaryButton>
    </div>
  );
}
