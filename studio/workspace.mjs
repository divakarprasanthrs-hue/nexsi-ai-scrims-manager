import { defaultRules, normalize } from '../public/core.mjs';
export function emptyWorkspace() {
  return {
    tournaments: [
      {
        id: 'workspace',
        name: 'NEXSI Scrims Workspace',
        date: '',
        category: 'Free Fire · Battle Royale',
        capacity: 12,
        planned: 6,
        status: 'Upcoming',
        rules: defaultRules(),
        teams: [],
        matches: [],
        lobbies: [],
        uploads: [],
      },
    ],
    active: 'workspace',
    social: {
      discord: '',
      instagram: 'https://www.instagram.com/nexisesp.in/',
      handle: '@nexisesp.in',
    },
  };
}
export const group = (t) => t.groupId || t.id;
export const siblings = (state, t) =>
  state.tournaments.filter((x) => group(x) === group(t));
export function addLobby(state, t, name, copy = false) {
  name = name.trim();
  const rooms = siblings(state, t);
  if (
    !normalize(name) ||
    rooms.some((room) => normalize(room.lobbyName) === normalize(name))
  )
    throw Error('Choose a unique lobby name.');
  const room = {
    id: crypto.randomUUID(),
    groupId: group(t),
    lobbyName: name,
    name: t.name,
    date: t.date,
    category: t.category,
    capacity: t.capacity,
    planned: t.planned,
    status: 'Upcoming',
    rules: structuredClone(t.rules),
    teams: copy ? structuredClone(t.teams) : [],
    matches: [],
    lobbies: [],
    uploads: [],
    workflowLocked: false,
  };
  state.tournaments.push(room);
  state.active = room.id;
  return room;
}
export function socialUrl(value) {
  if (!value) return '';
  if (typeof value !== 'string' || new URL(value).protocol !== 'https:')
    throw Error('Use an HTTPS link.');
  return value;
}
function check(condition) {
  if (!condition) throw Error('Invalid workspace data. Check the backup file.');
}
const str = (x) => typeof x === 'string' && x.trim().length > 0;
const num = (x) =>
  typeof x === 'number' &&
  Number.isFinite(x) &&
  Math.abs(x) <= Number.MAX_SAFE_INTEGER;
function unique(items, key) {
  check(Array.isArray(items));
  const values = items.map((x) => x[key]);
  check(values.every(str) && new Set(values).size === items.length);
  return new Set(values);
}
export function validateWorkspace(s) {
  const ids = unique(s.tournaments, 'id');
  check(ids.size > 0 && s.social && str(s.social.handle));
  socialUrl(s.social.discord);
  socialUrl(s.social.instagram);
  if (!ids.has(s.active)) s.active = s.tournaments[0].id;
  for (const t of s.tournaments) {
    check(
      str(t.name) &&
        ids.has(group(t)) &&
        Number.isInteger(t.planned) &&
        t.planned >= 1 &&
        t.planned <= 1000,
    );
    t.lobbyName ??= 'Lobby 1';
    check(
      str(t.lobbyName) &&
        num(t.rules.kill) &&
        t.rules.kill >= 0 &&
        Array.isArray(t.rules.placement) &&
        t.rules.placement.every(num),
    );
    check(
      !t.rules.tie ||
        (Array.isArray(t.rules.tie) &&
          t.rules.tie.every((x) =>
            ['kp', 'wins', 'best', 'kills'].includes(x),
          )),
    );
    const teams = unique(t.teams, 'id');
    check(
      teams.size <= 100 &&
        t.teams.every(
          (x) =>
            str(x.name) &&
            (!x.players || (Array.isArray(x.players) && x.players.every(str))),
        ),
    );
    for (const matches of [
      t.matches,
      ...(t.scoreResetBackup ? [t.scoreResetBackup.matches] : []),
    ]) {
      unique(matches, 'id');
      const used = new Set();
      for (const m of matches) {
        check(
          Number.isInteger(m.number) &&
            m.number > 0 &&
            m.number <= 1000 &&
            !used.has(m.number),
        );
        used.add(m.number);
        t.planned = Math.max(t.planned, m.number);
        unique(m.rows, 'teamId');
        check(
          m.rows.length > 0 &&
            m.rows.every(
              (r) =>
                teams.has(r.teamId) &&
                Number.isSafeInteger(r.kills) &&
                r.kills >= 0 &&
                (r.totalPoints != null
                  ? num(r.totalPoints)
                  : Number.isInteger(r.place) && r.place > 0) &&
                [0, 1].includes(r.win ?? 0) &&
                num(r.bonus ?? 0) &&
                num(r.penalty ?? 0),
            ),
        );
      }
    }
  }
  return s;
}
