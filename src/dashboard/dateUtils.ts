/**
 * Zentrale lokale Datums-Hilfsfunktionen für das Yagibasan Capital Finanz-Dashboard.
 * Verwendet durchgehend die lokale Kalenderzeit (statt UTC toISOString()),
 * damit rund um Mitternacht niemals gemischte Datumsstände (z. B. 27.12. vs. 28.12.) entstehen.
 */

export function getLocalTodayIso(now: Date = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatDateDE(iso?: string | null): string {
  if (typeof iso === 'string') {
    const trimmed = iso.trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (m) {
      return `${m[3]}.${m[2]}.${m[1]}`;
    }
  }
  const today = getLocalTodayIso();
  const [y, m, d] = today.split('-');
  return `${d}.${m}.${y}`;
}

export function todayFormattedDE(now: Date = new Date()): string {
  return formatDateDE(getLocalTodayIso(now));
}
