import { api, jsonBody } from '../api/client';
import { useAuthStore } from '../store/authStore';
import type { Team } from '../models/team';
import type { TeamMember } from '../models/teamMember';
import type { TeamJoinRequest } from '../models/teamJoinRequest';

export interface TeamWithExtras extends Team {
  sport_name: string;
  sport_image: string;
  members: (TeamMember & { full_name?: string })[];
  member_count: number;
  captain_user_id: string;
  pending_requests: (TeamJoinRequest & { requester_name?: string })[];
}

interface ServerTeam {
  team_id: string; created_by: string; sport_id: string; team_name: string;
  description: string; required_players: number; team_status: Team['team_status'];
  created_at: string;
  members: { user_id: string; full_name: string; member_role: 'captain' | 'member';
    membership_status: 'active' | 'left'; joined_at: string }[];
}

interface ServerRequest {
  request_id: string; team_id: string; user_id: string; message: string;
  request_status: TeamJoinRequest['request_status']; requested_at: string;
  responded_at: string | null; requester_name?: string;
}

const requestTeams = new Map<string, string>();

function adaptRequest(item: ServerRequest): TeamJoinRequest & { requester_name?: string } {
  requestTeams.set(item.request_id, item.team_id);
  return { request_id: item.request_id, team_id: item.team_id, player_id: item.user_id,
    message: item.message, request_status: item.request_status,
    requested_at: item.requested_at, responded_at: item.responded_at,
    requester_name: item.requester_name };
}

function adaptTeam(item: ServerTeam, requests: ServerRequest[] = []): TeamWithExtras {
  const members = item.members.map((member) => ({ ...member,
    team_member_id: `${item.team_id}:${member.user_id}`, team_id: item.team_id }));
  return {
    team_id: item.team_id, created_by: item.created_by, sport_id: item.sport_id,
    team_name: item.team_name, description: item.description ?? '',
    required_players: item.required_players, team_status: item.team_status,
    created_date: item.created_at.slice(0, 10),
    sport_name: item.sport_id.replace(/^./, (letter) => letter.toUpperCase()),
    sport_image: `/images/sport_${item.sport_id}.jpg`,
    members, member_count: members.length,
    captain_user_id: members.find((member) => member.member_role === 'captain')?.user_id ?? item.created_by,
    pending_requests: requests.filter((request) => request.request_status === 'pending').map(adaptRequest),
  };
}

export const teamRepository = {
  async getTeams(sportId?: string): Promise<TeamWithExtras[]> {
    const query = sportId ? `?sport_id=${encodeURIComponent(sportId)}` : '';
    const result = await api<{ teams: ServerTeam[] }>(`/teams${query}`);
    return result.teams.map((team) => adaptTeam(team));
  },

  async getTeam(teamId: string): Promise<TeamWithExtras | null> {
    let result: { team: ServerTeam };
    try { result = await api<{ team: ServerTeam }>(`/teams/${encodeURIComponent(teamId)}`); }
    catch (error) {
      if (error instanceof Error && error.message === 'Team not found') return null;
      throw error;
    }
    const userId = useAuthStore.getState().user?.user_id;
    const captain = result.team.members.some((member) => member.user_id === userId && member.member_role === 'captain');
    const requests = captain ? (await api<{ requests: ServerRequest[] }>(`/teams/${encodeURIComponent(teamId)}/requests`)).requests : [];
    return adaptTeam(result.team, requests);
  },

  async createTeam(input: {
    created_by: string; player_id: string; sport_id: string;
    team_name: string; description: string; required_players: number;
  }): Promise<Team> {
    const result = await api<{ team: ServerTeam }>('/teams', { method: 'POST', ...jsonBody({
      sport_id: input.sport_id, team_name: input.team_name,
      description: input.description, required_players: input.required_players,
    }) });
    return adaptTeam(result.team);
  },

  async sendJoinRequest(teamId: string, _playerId: string, _userId: string, message: string): Promise<TeamJoinRequest> {
    const result = await api<{ request: ServerRequest }>(`/teams/${encodeURIComponent(teamId)}/requests`, {
      method: 'POST', ...jsonBody({ message }),
    });
    return adaptRequest(result.request);
  },

  async respondToRequest(requestId: string, accept: boolean, _actorUserId: string): Promise<TeamJoinRequest> {
    const teamId = requestTeams.get(requestId);
    if (!teamId) throw new Error('Refresh the team details before responding to this request.');
    const result = await api<{ request: ServerRequest }>(`/teams/${encodeURIComponent(teamId)}/requests/${encodeURIComponent(requestId)}/decision`, {
      method: 'POST', ...jsonBody({ decision: accept ? 'accepted' : 'rejected' }),
    });
    return adaptRequest(result.request);
  },

  async removeMember(teamId: string, memberUserId: string, _actorUserId: string): Promise<TeamWithExtras> {
    await api<void>(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(memberUserId)}`, { method: 'DELETE' });
    const updated = await this.getTeam(teamId);
    if (!updated) throw new Error('Team not found');
    return updated;
  },

  async updateTeam(teamId: string, _actorUserId: string, patch: Partial<Pick<Team, 'team_name' | 'description' | 'required_players'>>): Promise<TeamWithExtras> {
    await api(`/teams/${encodeURIComponent(teamId)}`, { method: 'PATCH', ...jsonBody(patch) });
    const updated = await this.getTeam(teamId);
    if (!updated) throw new Error('Team not found');
    return updated;
  },

  async getMembers(teamId: string): Promise<TeamMember[]> {
    return (await this.getTeam(teamId))?.members ?? [];
  },
};
