import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultRules, standings, score } from '../public/core.mjs';
import {
  orderedNames,
  parseMatchPaste,
  matchTemplate,
  nextMatch,
} from '../public/workflow.mjs';
import { setupView, entryView } from '../public/simple-ui.mjs';
const teams = [
  { id: 'a', name: 'NEXSI ESPORTS' },
  { id: 'b', name: 'TAMIL KINGS' },
];
const rules = defaultRules();
test('shortlist preserves order and strips numbering', () => {
  assert.deepEqual(
    orderedNames('01) NEXSI ESPORTS\n2. TAMIL KINGS'),
    teams.map((t) => t.name),
  );
  assert.throws(() => orderedNames('Alpha\n1) ALPHA'), /Duplicate/);
});
test('numeric and named paste formats map to roster order', () => {
  const a = parseMatchPaste('17, 5, 1\n12, 3', teams, rules);
  assert.deepEqual(a, [
    { teamId: 'a', totalPoints: 17, kills: 5, win: 1 },
    { teamId: 'b', totalPoints: 12, kills: 3, win: 0 },
  ]);
  assert.deepEqual(
    parseMatchPaste(
      '1) NEXSI ESPORTS | 17 | 5 | 1\n2) TAMIL KINGS | 12 | 3',
      teams,
      rules,
    ),
    a,
  );
  assert.throws(
    () =>
      parseMatchPaste(
        'TAMIL KINGS | 17 | 5\nNEXSI ESPORTS | 12 | 3',
        teams,
        rules,
      ),
    /Line 1/,
  );
});
test('incomplete, invalid and duplicate-win results are rejected', () => {
  assert.throws(() => parseMatchPaste('17, 5', teams, rules));
  assert.throws(() => parseMatchPaste('17, 5, 1\n12, 3, 1', teams, rules));
  assert.throws(() => parseMatchPaste('17, 2.5\n12, 3', teams, rules));
});
test('fixed matches accumulate and corrections replace prior scores', () => {
  const t = { teams, planned: 2, rules, matches: [] };
  assert.equal(nextMatch(t), 1);
  t.matches.push({
    number: 1,
    rows: parseMatchPaste('17, 5, 1\n12, 3', teams, rules),
  });
  assert.equal(nextMatch(t), 2);
  t.matches.push({
    number: 2,
    rows: parseMatchPaste('9, 2\n18, 6, 1', teams, rules),
  });
  assert.equal(nextMatch(t), null);
  assert.equal(standings(teams, t.matches, rules)[0].tp, 30);
  t.matches[0].rows = parseMatchPaste('20, 8, 1\n12, 3', teams, rules);
  assert.equal(standings(teams, t.matches, rules)[0].tp, 30);
  assert.equal(
    standings(teams, t.matches, rules).find((t) => t.id === 'a').tp,
    29,
  );
  assert.deepEqual(score(t.matches[0].rows[0], rules), {
    kp: 8,
    pp: 12,
    tp: 20,
    wins: 1,
    adjustment: 0,
  });
});
test('setup and entry render ordered templates and lock started rosters', () => {
  const t = { name: 'Test', teams, planned: 2, rules, matches: [] };
  assert.match(setupView(t), /Shortlisted teams/);
  t.workflowLocked = true;
  assert.match(setupView(t), /locked/);
  assert.match(entryView(t, 1), /NEXSI ESPORTS/);
  assert.equal(
    matchTemplate(teams, [], rules),
    '1) NEXSI ESPORTS | \n2) TAMIL KINGS | ',
  );
});
