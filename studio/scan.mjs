import { normalize, similarity, score } from '../public/core.mjs';

// Match whole names first. Require a clear margin for fuzzy OCR suggestions.
function resolve(name, names) {
  const key = normalize(name);
  if (!key || key.length > 100) return;
  const ranked = names
    .map((x) => ({ ...x, quality: similarity(key, x.name) }))
    .sort((a, b) => b.quality - a.quality);
  const [first, second] = ranked;
  if (
    first?.quality >= 0.82 &&
    (!second || first.quality - second.quality > 0.1)
  )
    return first;
}
export function scanScores(text, t, mode) {
  const players = mode === 'players';
  const names = t.teams.flatMap((team) => {
    if (!players) return [{ name: team.name, id: team.id }];
    const roster = team.players?.length
      ? team.players
      : (t.lobbies || []).find((x) => x.teamId === team.id)?.players || [];
    return roster.map((name) => ({ name, id: team.id }));
  });
  const matches = new Map(),
    ambiguous = new Set(),
    unread = [],
    seen = new Set(),
    places = new Map(),
    fuzzy = [];
  for (const original of text.split(/\r?\n/)) {
    let line = original
      .replace(/[|,:;=\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!line) continue;
    let place,
      kills,
      totalPoints,
      win = 0,
      name;
    const m =
      mode === 'rank'
        ? line.match(/^#?\s*(\d+)[.)]?\s+(.+?)\s+(\d+)\s*(?:kills?|elims?)?$/i)
        : players
          ? line.match(/^(.+?)\s+(\d+)\s*(?:kills?|elims?)?$/i)
          : mode === 'board'
            ? line.match(
                /^#?(\d+)[.)]?\s+(.+?)\s+([01])\s+(\d+(?:\.\d+)?)\s+(\d+)\s+(\d+(?:\.\d+)?)$/,
              )
            : line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+(\d+)(?:\s+([01]))?$/);
    if (!m) {
      unread.push(original);
      continue;
    }
    if (mode === 'rank') {
      place = +m[1];
      name = m[2];
      kills = +m[3];
      win = +(place === 1);
    } else if (mode === 'board') {
      name = m[2];
      win = +m[3];
      kills = +m[5];
      totalPoints = +m[6];
    } else if (players) {
      name = m[1];
      kills = +m[2];
    } else {
      name = m[1];
      totalPoints = +m[2];
      kills = +m[3];
      win = +(m[4] || 0);
    }
    const hit = resolve(name, names);
    if (
      !hit ||
      !Number.isSafeInteger(kills) ||
      (mode === 'rank' && (!place || place > t.teams.length))
    ) {
      unread.push(original);
      continue;
    }
    const { id } = hit;
    if (hit.quality < 1) fuzzy.push(name + ' → ' + hit.name);
    if (seen.has(normalize(hit.name))) {
      ambiguous.add(id);
      continue;
    }
    seen.add(normalize(hit.name));
    if (place) {
      if (places.has(place)) {
        ambiguous.add(id);
        ambiguous.add(places.get(place));
      }
      places.set(place, id);
      totalPoints = score({ place, kills }, t.rules).tp;
    }
    if (players) kills += matches.get(id)?.kills || 0;
    matches.set(id, { kills, totalPoints, win });
  }
  for (const id of ambiguous) matches.delete(id);
  const draft = t.teams
    .map(({ id, name }, i) => {
      const row = matches.get(id);
      return (
        i +
        1 +
        ') ' +
        name +
        ' | ' +
        (row ? [row.totalPoints ?? '', row.kills, row.win].join(' | ') : '')
      );
    })
    .join('\n');
  return {
    draft,
    found: matches.size,
    unread,
    fuzzy,
    ambiguous: ambiguous.size,
  };
}
