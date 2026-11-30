import { api, clearToken, getToken, jsonBody, saveToken } from '../api/client';
import type { User } from '../models/user';
import type { Player } from '../models/player';

export interface Session {
  user: User;
  player?: Player;
  token: string;
}

type ServerUser = Omit<User, 'password_hash' | 'registration_date' | 'profile_image'> & {
  profile_image?: string | null;
  preferred_sport?: string | null;
  skill_level?: string | null;
  city?: string | null;
  bio?: string | null;
};

function adaptUser(raw: ServerUser): User {
  return {
    ...raw,
    profile_image: raw.profile_image ?? undefined,
    password_hash: '',
    registration_date: '',
  };
}

function adaptPlayer(raw: ServerUser): Player | undefined {
  if (raw.role !== 'player') return undefined;
  return {
    player_id: raw.user_id,
    user_id: raw.user_id,
    preferred_sport: raw.preferred_sport ?? '',
    skill_level: raw.skill_level === 'intermediate' || raw.skill_level === 'pro' ? raw.skill_level : 'beginner',
    city: raw.city ?? '',
    bio: raw.bio ?? '',
  };
}

function session(raw: ServerUser, token: string): Session {
  return { user: adaptUser(raw), player: adaptPlayer(raw), token };
}

export const authRepository = {
  async login(email: string, password: string): Promise<Session> {
    const result = await api<{ user: ServerUser; token: string }>('/auth/login', {
      method: 'POST', ...jsonBody({ email, password }),
    });
    saveToken(result.token);
    return session(result.user, result.token);
  },

  async register(input: {
    full_name: string; email: string; phone_number: string; password: string;
    role: 'player' | 'admin'; preferred_sport?: string; city?: string;
  }): Promise<Session> {
    const result = await api<{ user: ServerUser; token: string }>('/auth/register', {
      method: 'POST', ...jsonBody({ ...input, phone_number: input.phone_number.replace(/\D/g, '').slice(-10) }),
    });
    return session(result.user, result.token);
  },

  async resetPassword(_email: string, _newPassword: string): Promise<void> {
    throw new Error('Password reset by email is not available yet. Please contact the venue owner.');
  },

  async logout(): Promise<void> {
    try { await api<void>('/auth/logout', { method: 'POST' }); }
    finally { clearToken(); }
  },

  async currentUser(): Promise<Session | null> {
    const token = getToken();
    if (!token) return null;
    try {
      const result = await api<{ user: ServerUser }>('/auth/me');
      return session(result.user, token);
    } catch {
      clearToken();
      return null;
    }
  },

  async updateProfile(_userId: string, patch: Partial<Pick<User, 'full_name' | 'phone_number' | 'profile_image'>>): Promise<User> {
    const result = await api<{ user: ServerUser }>('/auth/me', { method: 'PATCH', ...jsonBody(patch) });
    return adaptUser(result.user);
  },

  async updatePlayerProfile(_playerId: string, patch: Partial<Player>): Promise<Player> {
    const result = await api<{ user: ServerUser }>('/auth/me', { method: 'PATCH', ...jsonBody(patch) });
    return adaptPlayer(result.user)!;
  },
};
