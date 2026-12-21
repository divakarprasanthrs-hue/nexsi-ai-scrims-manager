export const defaultRules = () => ({
  kill: 1,
  placement: [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0],
  tie: ['kp', 'wins', 'best'],
});
export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
export function parseTeams(text, existing = []) {
  const seen = new Set(existing.map(normalize)),
    names = [],
    duplicates = [];
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim().replace(/\s+/g, ' ');
    if (!name) continue;
    if (seen.has(normalize(name))) duplicates.push(name);
    else {
      seen.add(normalize(name));
      names.push(name);
    }
  }
  return { names, duplicates };
}
export function similarity(a, b) {
  a = normalize(a);
  b = normalize(b);
  if (!a || !b) return 0;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        next[j - 1] + 1,
        row[j] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return 1 - row[b.length] / Math.max(a.length, b.length);
}
const round = (n) => Math.round(n * 1e8) / 1e8;
export function score(row, rules) {
  const kp = round(Number(row.kills) * Number(rules.kill));
  if (row.totalPoints != null) {
    const tp = Number(row.totalPoints);
    return {
      kp,
      pp: Math.round((tp - kp) * 1e8) / 1e8,
      tp,
      wins: Number(row.win || 0),
      adjustment: 0,
    };
  }
  const pp = Number(rules.placement[Number(row.place) - 1] ?? 0);
  const adjustment = Number(row.bonus || 0) - Number(row.penalty || 0);
  return {
    kp,
    pp,
    tp: round(kp + pp + adjustment),
    wins: Number(row.place) === 1 ? 1 : 0,
    adjustment,
  };
}
export function standings(teams, matches, rules) {
  const map = new Map(
    teams.map((t) => [
      t.id,
      {
        id: t.id,
        name: t.name,
        logo: t.logo || '',
        kp: 0,
        pp: 0,
        tp: 0,
        wins: 0,
        kills: 0,
        best: Infinity,
        played: 0,
      },
    ]),
  );
  for (const m of matches)
    for (const r of m.rows) {
      const t = map.get(r.teamId);
      if (!t) continue;
      const s = score(r, rules);
      t.kp = round(t.kp + s.kp);
      t.pp = round(t.pp + s.pp);
      t.tp = round(t.tp + s.tp);
      t.wins += s.wins;
      t.kills += Number(r.kills);
      if (Number(r.place) > 0) t.best = Math.min(t.best, Number(r.place));
      t.played++;
    }
  return [...map.values()].sort((a, b) => {
    if (b.tp !== a.tp) return b.tp - a.tp;
    for (const key of rules.tie || ['kp', 'wins', 'best']) {
      if (a[key] !== b[key])
        return key === 'best' ? a[key] - b[key] : b[key] - a[key];
    }
    return a.name.localeCompare(b.name);
  });
}
export function validateRows(rows, teams, rules) {
  const ids = new Set(),
    places = new Set(),
    valid = new Set(teams.map((t) => t.id));
  if (!rows.length) return 'Add at least one team result.';
  for (const r of rows) {
    if (!valid.has(r.teamId) || ids.has(r.teamId))
      return 'Select each registered team only once.';
    if (
      !Number.isInteger(Number(r.place)) ||
      Number(r.place) < 1 ||
      Number(r.place) > rules.placement.length ||
      places.has(Number(r.place))
    )
      return 'Placements must be unique and within the scoring range.';
    if (
      !Number.isInteger(Number(r.kills)) ||
      Number(r.kills) < 0 ||
      Number(r.bonus || 0) < 0 ||
      Number(r.penalty || 0) < 0 ||
      ![r.bonus || 0, r.penalty || 0].every((x) => Number.isFinite(Number(x)))
    )
      return 'Enter valid nonnegative kills, bonuses and penalties.';
    ids.add(r.teamId);
    places.add(Number(r.place));
  }
  return '';
}
