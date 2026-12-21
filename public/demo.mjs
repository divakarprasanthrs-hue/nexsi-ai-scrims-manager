import { defaultRules } from './core.mjs';
export const uid = () => crypto.randomUUID();
export function demo() {
  const names = [
    'NEXSI ESPORTS',
    'TAMIL KINGS',
    'DARK KNIGHTS',
    'TEAM PHOENIX',
    'ROYAL GAMING',
    'DRAGON ESPORTS',
    'TITAN ESPORTS',
    'WARRIORS',
    'SHADOW ESPORTS',
    'ELITE GAMING',
    'FIRE SQUAD',
    'VICTORY ESPORTS',
  ];
  const teams = names.map((name, i) => ({
    id: 'demo-' + i,
    name,
    players: [],
    logo: '',
  }));
  const matches = [0, 1, 2].map((n) => ({
    id: 'match-' + n,
    number: n + 1,
    date: '2026-12-19',
    rows: teams.map((t, i) => ({
      teamId: t.id,
      place: ((i + n * 3) % 12) + 1,
      kills: Math.max(0, 15 - i + ((n * 7 + i * 3) % 7) - 3),
      bonus: 0,
      penalty: 0,
    })),
  }));
  return {
    id: 'demo',
    name: 'NEXSI Winter Scrims',
    date: '2026-12-19',
    category: 'Free Fire • Battle Royale',
    capacity: 12,
    planned: 6,
    status: 'Demo workspace',
    rules: defaultRules(),
    teams,
    matches,
    lobbies: [],
    uploads: [],
    demo: true,
  };
}
