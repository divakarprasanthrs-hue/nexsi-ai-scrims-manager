import { normalize, score } from './core.mjs';

export function orderedNames(text) {
  const names = [],
    seen = new Set();
  for (const raw of String(text).split(/\r?\n/)) {
    const name = raw
      .trim()
      .replace(/^(?:#?\d+\s*[).:\-]\s*)/, '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!name) continue;
    const key = normalize(name);
    if (name.includes('|'))
      throw Error('Remove the | character from team names.');
    if (!key) throw Error('Each team needs a name.');
    if (seen.has(key)) throw Error('Duplicate team: ' + name);
    seen.add(key);
    names.push(name);
  }
  return names;
}

export function parseMatchPaste(text, teams, rules) {
  const lines = String(text)
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (lines.length !== teams.length)
    throw Error(
      'Enter exactly ' +
        teams.length +
        ' lines, one per team in shortlist order.',
    );
  let wins = 0;
  return lines.map((line, i) => {
    const clean = line.replace(/^#?\d+\s*(?:[):]|\.(?=\s))\s*/, '');
    const labeled = clean.match(
      /^(.+?)\s*[:|–—-]\s*(\d+(?:\.\d+)?)\s*(?:points?|pts?)\s*[,|–—-]?\s*(\d+)\s*kills?$/i,
    );
    let parts = labeled
      ? [labeled[1], labeled[2], labeled[3]]
      : clean.includes('|')
        ? clean.split('|')
        : clean.includes(',')
          ? clean.split(',')
          : clean.split(/\s+/);
    parts = parts.map((x) => x.trim());
    const named =
      parts.length >= 3 &&
      ((clean.includes('|') &&
        normalize(parts[0]) === normalize(teams[i].name)) ||
        !/^\d+(?:\.\d+)?$/.test(parts[0]));
    if (named) {
      if (normalize(parts[0]) !== normalize(teams[i].name))
        throw Error('Line ' + (i + 1) + ' must be ' + teams[i].name + '.');
      parts = parts.slice(1);
    }
    if (
      parts.length < 2 ||
      parts.length > 3 ||
      parts.some((x) => !/^\d+(?:\.\d+)?$/.test(x))
    )
      throw Error(
        'Line ' + (i + 1) + ': use total points, kills, optional win (0 or 1).',
      );
    const [totalPoints, kills, win = 0] = parts.map(Number);
    if (
      !Number.isFinite(totalPoints) ||
      !Number.isSafeInteger(kills) ||
      kills < 0 ||
      ![0, 1].includes(win)
    )
      throw Error(
        'Line ' + (i + 1) + ': kills must be whole and win must be 0 or 1.',
      );
    wins += win;
    if (wins > 1) throw Error('Only one team can have a win in each match.');
    return { teamId: teams[i].id, kills, totalPoints, win };
  });
}

export function matchTemplate(teams, rows = [], rules) {
  return teams
    .map((team, i) => {
      const r = rows.find((x) => x.teamId === team.id);
      if (!r) return i + 1 + ') ' + team.name + ' | ';
      const s = score(r, rules);
      return (
        i +
        1 +
        ') ' +
        team.name +
        ' | ' +
        s.tp +
        ' | ' +
        r.kills +
        ' | ' +
        s.wins
      );
    })
    .join('\n');
}

export function nextMatch(t) {
  const used = new Set(t.matches.map((m) => Number(m.number)));
  for (let n = 1; n <= Number(t.planned); n++) if (!used.has(n)) return n;
  return null;
}

export function saveMatchRows(t, number, rows) {
  const old = t.matches.find((m) => Number(m.number) === number);
  if (!Number.isInteger(number) || number < 1 || number > Number(t.planned))
    throw Error('Match is outside the planned count.');
  if (!old && number !== nextMatch(t))
    throw Error('Save the next match in sequence.');
  if (!rows.length || new Set(rows.map((r) => r.teamId)).size !== rows.length)
    throw Error('Each team can appear once.');
  const previous = new Map((old?.rows || []).map((r) => [r.teamId, r]));
  const merged = rows.map((r) => {
    const prior = previous.get(r.teamId);
    if (r.totalPoints != null && prior?.place && t.rules) {
      const before = score(prior, t.rules);
      if (
        before.tp === r.totalPoints &&
        before.wins === (r.win || 0) &&
        prior.kills === r.kills
      )
        return prior;
    }
    return { ...r };
  });
  if (old) old.rows = merged;
  else
    t.matches.push({
      id: crypto.randomUUID(),
      number,
      date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10),
      rows: merged,
    });
}

export function resetResults(t) {
  if (!t.matches.length) throw Error('There are no scores to reset.');
  t.scoreResetBackup = {
    matches: structuredClone(t.matches),
    date: new Date().toISOString(),
  };
  t.matches = [];
  t.workflowLocked = true;
}

export function restoreResults(t) {
  if (!t.scoreResetBackup) throw Error('No reset backup is available.');
  t.matches = structuredClone(t.scoreResetBackup.matches);
  delete t.scoreResetBackup;
  t.workflowLocked = true;
}
