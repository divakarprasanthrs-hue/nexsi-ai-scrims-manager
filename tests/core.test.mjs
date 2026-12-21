import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultRules,
  normalize,
  parseTeams,
  similarity,
  score,
  standings,
  validateRows,
} from '../public/core.mjs';
import { demo } from '../public/demo.mjs';
test('normalizes team names and removes duplicates', () => {
  assert.equal(normalize(' NEXSI  ESPORTS '), 'nexsiesports');
  assert.deepEqual(parseTeams(' Alpha \nALPHA\n Beta ', ['beta']), {
    names: ['Alpha'],
    duplicates: ['ALPHA', 'Beta'],
  });
});
test('fuzzy matching handles OCR differences', () => {
  assert.equal(similarity('NEXSI', 'nexsi'), 1);
  assert.ok(similarity('NEXS1', 'NEXSI') >= 0.8);
});
test('scores kills, placement, bonuses and penalties', () => {
  assert.deepEqual(
    score({ kills: 10, place: 2, bonus: 3, penalty: 1 }, defaultRules()),
    { kp: 10, pp: 9, tp: 21, wins: 0, adjustment: 2 },
  );
});
test('three match standings accumulate and recalculate after correction', () => {
  const t = demo(),
    r = standings(t.teams, t.matches, t.rules);
  assert.equal(r.length, 12);
  assert.equal(
    r.reduce((n, x) => n + x.wins, 0),
    3,
  );
  assert.equal(
    r.reduce((n, x) => n + x.tp, 0),
    r.reduce((n, x) => n + x.kp + x.pp, 0),
  );
  t.matches.pop();
  assert.equal(
    standings(t.teams, t.matches, t.rules).reduce((n, x) => n + x.wins, 0),
    2,
  );
});
test('rejects duplicate teams and placements', () => {
  const teams = [{ id: 'a' }, { id: 'b' }],
    rules = defaultRules();
  assert.ok(
    validateRows(
      [
        { teamId: 'a', place: 1, kills: 2 },
        { teamId: 'a', place: 2, kills: 1 },
      ],
      teams,
      rules,
    ),
  );
  assert.ok(
    validateRows(
      [
        { teamId: 'a', place: 1, kills: 2 },
        { teamId: 'b', place: 1, kills: 1 },
      ],
      teams,
      rules,
    ),
  );
  assert.equal(
    validateRows([{ teamId: 'a', place: 1, kills: 2 }], teams, rules),
    '',
  );
});
