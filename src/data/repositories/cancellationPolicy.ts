type SlotTime = { slot_date: string; start_time: string };

export type CancellationOutcome = 'full-refund' | 'no-refund' | 'started';

export function cancellationPolicy(slots: SlotTime[], now = new Date()): CancellationOutcome {
  const firstStart = Math.min(...slots.map((slot) => new Date(`${slot.slot_date}T${slot.start_time}:00`).getTime()));
  if (!slots.length || !Number.isFinite(firstStart) || firstStart <= now.getTime()) return 'started';
  return firstStart - now.getTime() >= 24 * 60 * 60 * 1000 ? 'full-refund' : 'no-refund';
}
