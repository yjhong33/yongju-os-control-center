/** All tied items with the highest number of missed scheduled days in the chosen closed-day period. */
export function mostMissedItems(items) {
  const missed = items.map(item => ({ ...item, count: Math.max(0, item.eligible - item.done) })).filter(item => item.count > 0);
  const highest = Math.max(0, ...missed.map(item => item.count));
  return missed.filter(item => item.count === highest);
}
