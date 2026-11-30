import type { Turf } from '../models/turf';
import type { TurfImage } from '../models/turfImage';
import type { TurfSlot } from '../models/turfSlot';
import { format, addDays } from 'date-fns';
import { api, jsonBody } from '../api/client';
import type { ApiSlot, ApiTurf } from '../api/types';

export interface TurfWithExtras extends Turf {
  images: TurfImage[];
  sport_ids: string[];
  min_price: number;
}

export interface TurfQuery {
  sportId?: string;
  city?: string;
  query?: string;
  minRating?: number;
  maxPrice?: number;
  includeInactive?: boolean;
}

export interface CreateTurfInput {
  turf_name: string; description: string; address: string; city: string;
  opening_time: string; closing_time: string;
  sport_ids: string[]; image_urls: string[]; primary_image: string;
  turf_status?: Turf['turf_status'];
}

export interface TurfRepository {
  getTurfs(q?: TurfQuery): Promise<TurfWithExtras[]>;
  getTurf(id: string): Promise<TurfWithExtras | null>;
  getSlots(turfId: string, date: string, sportId?: string): Promise<TurfSlot[]>;
  createTurf(adminId: string, input: CreateTurfInput): Promise<Turf>;
  updateTurf(id: string, patch: Partial<CreateTurfInput & { turf_status?: Turf['turf_status'] }>): Promise<Turf>;
  deleteTurf(id: string): Promise<void>;
  blockSlot(slotId: string, blocked: boolean): Promise<TurfSlot>;
  generateSlots(input: { turfId: string; sportId: string; date: string; startHour: number; endHour: number; price: number }): Promise<number>;
}

function fromApiTurf(t: ApiTurf): TurfWithExtras {
  return {
    turf_id: t.turf_id, admin_id: t.owner_user_id, turf_name: t.turf_name,
    description: t.description, opening_time: t.opening_time, closing_time: t.closing_time,
    turf_status: t.turf_status, address: t.address, city: t.city, rating: 0,
    images: [], sport_ids: t.sport_ids, min_price: (t.min_price_paise ?? 0) / 100,
  };
}

function fromApiSlot(s: ApiSlot): TurfSlot {
  return { slot_id: s.slot_id, turf_id: s.turf_id, sport_id: s.sport_id,
    slot_date: s.slot_date, start_time: s.start_time, end_time: s.end_time,
    price: s.price_paise / 100, slot_status: s.slot_status };
}

export const turfRepository: TurfRepository = {
  async getTurfs(q = {}) {
    if (q.includeInactive) {
      const result = await api<{ turfs: ApiTurf[] }>('/turfs/owned');
      return result.turfs.map(fromApiTurf);
    }
    const params = new URLSearchParams();
    if (q.sportId) params.set('sport_id', q.sportId);
    if (q.city) params.set('city', q.city);
    if (q.query) params.set('q', q.query);
    const result = await api<{ turfs: ApiTurf[] }>(`/turfs?${params}`);
    return result.turfs.map(fromApiTurf).filter((turf) =>
      (!q.maxPrice || turf.min_price <= q.maxPrice) && (!q.minRating || turf.rating >= q.minRating));
  },

  async getTurf(id) {
    try {
      const result = await api<{ turf: ApiTurf }>(`/turfs/${encodeURIComponent(id)}`);
      return fromApiTurf(result.turf);
    } catch (error) {
      if (error instanceof Error && error.message === 'Turf not found') {
        try {
          const result = await api<{ turf: ApiTurf }>(`/turfs/owned/${encodeURIComponent(id)}`);
          return fromApiTurf(result.turf);
        } catch (ownedError) {
          if (ownedError instanceof Error && ownedError.message === 'Turf not found') return null;
          throw ownedError;
        }
      }
      throw error;
    }
  },

  async getSlots(turfId, date, sportId) {
    if (!sportId) {
      const turf = await this.getTurf(turfId);
      if (!turf) return [];
      const groups = await Promise.all(turf.sport_ids.map((id) => this.getSlots(turfId, date, id)));
      return groups.flat().sort((a, b) => a.start_time.localeCompare(b.start_time));
    }
    const result = await api<{ slots: ApiSlot[] }>(`/turfs/${encodeURIComponent(turfId)}/slots?date=${encodeURIComponent(date)}&sport_id=${encodeURIComponent(sportId)}`);
    return result.slots.map(fromApiSlot);
  },

  async createTurf(_adminId, input) {
    const result = await api<{ turf: ApiTurf }>('/turfs', { method: 'POST', ...jsonBody(input) });
    return fromApiTurf(result.turf);
  },

  async updateTurf(id, patch) {
    const { image_urls: _images, primary_image: _primary, ...body } = patch;
    const result = await api<{ turf: ApiTurf }>(`/turfs/${encodeURIComponent(id)}`, { method: 'PATCH', ...jsonBody(body) });
    return fromApiTurf(result.turf);
  },

  async deleteTurf(_id) {
    throw new Error('Venue deletion is unavailable. Deactivate the venue instead.');
  },

  async blockSlot(slotId, blocked) {
    const found = await api<{ slot: ApiSlot }>(`/turfs/slots/${encodeURIComponent(slotId)}`);
    const result = await api<{ slot: ApiSlot }>(`/turfs/${encodeURIComponent(found.slot.turf_id)}/slots/${encodeURIComponent(slotId)}`, {
      method: 'PATCH', ...jsonBody({ slot_status: blocked ? 'blocked' : 'available' }),
    });
    return fromApiSlot(result.slot);
  },

  async generateSlots(input) {
    const { turfId, sportId, date, startHour, endHour, price } = input;
    if (!Number.isInteger(startHour) || !Number.isInteger(endHour) || startHour >= endHour) throw new Error('Invalid slot hours');
    if (!Number.isFinite(price) || price < 1) throw new Error('Minimum slot price is ₹1');
    const existing = await this.getSlots(turfId, date, sportId);
    let count = 0;
    for (let hour = startHour; hour < endHour; hour++) {
      const start = `${String(hour).padStart(2, '0')}:00`;
      const end = `${String(hour + 1).padStart(2, '0')}:00`;
      if (existing.some((slot) => slot.start_time === start && slot.end_time === end)) continue;
      await api(`/turfs/${encodeURIComponent(turfId)}/slots`, { method: 'POST', ...jsonBody({
        date, sport_id: sportId, start_time: start, end_time: end, price_paise: Math.round(price * 100),
      }) });
      count++;
    }
    return count;
  },
};

export const next7Days = (): string[] =>
  Array.from({ length: 7 }, (_, i) => format(addDays(new Date(), i), 'yyyy-MM-dd'));

export const nextBookingDays = (): string[] =>
  Array.from({ length: 14 }, (_, i) => format(addDays(new Date(), i), 'yyyy-MM-dd'));
