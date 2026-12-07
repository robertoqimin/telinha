/** "agora há pouco", "há 5 min", "há 3 h", "há 2 dias". */
export function tempoRelativo(ms?: number): string {
  if (!ms) return 'nunca';
  const min = Math.round((Date.now() - ms) / 60_000);
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
}
