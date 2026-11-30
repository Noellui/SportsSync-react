export function revenueBarHeight(revenue: number, maximum: number): number {
  if (maximum <= 0) return 0;
  return (Math.max(0, revenue) / maximum) * 120;
}
