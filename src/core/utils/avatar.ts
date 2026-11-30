const avatars: Record<string, string> = {
  u_noel: '/images/avatar_1.svg',
  u_p1: '/images/avatar_2.svg',
  u_p2: '/images/avatar_3.svg',
  u_p3: '/images/avatar_4.svg',
  u_p4: '/images/avatar_1.svg',
  u_p5: '/images/avatar_2.svg',
  u_p6: '/images/avatar_3.svg',
};

export function avatarForUser(userId: string | undefined, profileImage?: string): string {
  return profileImage || avatars[userId ?? ''] || '/images/avatar_4.svg';
}
