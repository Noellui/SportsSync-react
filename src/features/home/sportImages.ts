const sportImages: Record<string, string> = {
  s_football: '/images/sport_football.jpg',
  s_cricket: '/images/sport_cricket.jpg',
  s_basketball: '/images/sport_basketball.jpg',
  s_badminton: '/images/sport_badminton.jpg',
  s_tennis: '/images/sport_tennis.jpg',
  s_pickleball: '/images/sport_pickleball.jpg',
};

export function sportImageForId(sportId?: string | null): string | undefined {
  return sportId ? sportImages[sportId.startsWith('s_') ? sportId : `s_${sportId}`] : undefined;
}
