// The manufacturer scoring model from the brief. Each criterion is scored 0–5;
// the weighted result is shown out of 100. A serious labour or environmental
// violation disqualifies a manufacturer whatever the score.
export const CRITERIA = [
  { key: 'score_worker', label: 'Worker welfare', weight: 0.25 },
  { key: 'score_environment', label: 'Environmental management', weight: 0.25 },
  { key: 'score_traceability', label: 'Material traceability', weight: 0.2 },
  { key: 'score_craft', label: 'Craftsmanship', weight: 0.15 },
  { key: 'score_repair', label: 'Repairability and circularity', weight: 0.1 },
  { key: 'score_logistics', label: 'Logistics', weight: 0.05 },
];
export function scoreManufacturer(m) {
  if (m.disqualified) return { total: null, complete: false, disqualified: true, label: 'Disqualified' };
  const scored = CRITERIA.filter((c) => m[c.key] != null && m[c.key] !== '');
  if (!scored.length) return { total: null, complete: false, disqualified: false, label: 'Not scored' };
  const total = Math.round(scored.reduce((s, c) => s + (Number(m[c.key]) / 5) * c.weight * 100, 0));
  const complete = scored.length === CRITERIA.length;
  return { total, complete, disqualified: false, label: complete ? `${total} / 100` : `${total} / 100 (partial: ${scored.length} of 6 scored)` };
}
