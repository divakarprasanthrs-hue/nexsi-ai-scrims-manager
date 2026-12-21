import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyWorkspace,
  addLobby,
  siblings,
  validateWorkspace,
} from '../studio/workspace.mjs';
import { scanScores } from '../studio/scan.mjs';
import { cloudWriter } from '../studio/cloud.mjs';
import {
  parseMatchPaste,
  matchTemplate,
  saveMatchRows,
} from '../public/workflow.mjs';
import { standings } from '../public/core.mjs';
function lobby() {
  const s = validateWorkspace(emptyWorkspace()),
    t = s.tournaments[0];
  t.teams = [
    { id: 'a', name: 'Alpha', players: ['Asha', 'Lina'] },
    { id: 'b', name: 'Beta', players: ['Ravi'] },
  ];
  return { s, t };
}
test('legacy data opens as Lobby 1 and copied teams have independent scores', () => {
  const { s, t } = lobby();
  assert.equal(t.lobbyName, 'Lobby 1');
  saveMatchRows(t, 1, parseMatchPaste('7,2\n4,1', t.teams, t.rules));
  const other = addLobby(s, t, 'Lobby 2', true);
  assert.equal(other.matches.length, 0);
  other.teams[0].name = 'Gamma';
  assert.equal(t.teams[0].name, 'Alpha');
  assert.equal(siblings(s, other).length, 2);
  assert.throws(() => addLobby(s, t, 'LOBBY 2'));
  assert.equal(validateWorkspace(s).active, other.id);
});
test('invalid scores, unsafe links and repeated IDs are rejected before restore', () => {
  const { s, t } = lobby();
  s.social.instagram = 'javascript:void(0)';
  assert.throws(() => validateWorkspace(s));
  s.social.instagram = '';
  t.teams.push(t.teams[0]);
  assert.throws(() => validateWorkspace(s));
  t.teams.pop();
  t.matches = [
    { id: 'm', number: 1, rows: [{ teamId: 'a', kills: -1, totalPoints: 9 }] },
  ];
  assert.throws(() => validateWorkspace(s));
});
test('decimal totals stay intact and do not change tied ranks', () => {
  const { t } = lobby();
  t.rules.kill = 0.1;
  for (const [i, line] of ['0.1,1\n0.3,3', '0.2,2\n0,0'].entries())
    saveMatchRows(t, i + 1, parseMatchPaste(line, t.teams, t.rules));
  const ranks = standings(t.teams, t.matches, t.rules);
  assert.equal(ranks[0].tp, 0.3);
  assert.equal(ranks[0].kp, ranks[1].kp);
  assert.equal(
    parseMatchPaste('17.5,5\n0,0', t.teams, t.rules)[0].totalPoints,
    17.5,
  );
});
test('numeric team names round-trip through the match template', () => {
  const { t } = lobby();
  t.teams[0].name = '123';
  const rows = parseMatchPaste('17,5,1\n9,0', t.teams, t.rules);
  assert.deepEqual(
    parseMatchPaste(matchTemplate(t.teams, rows, t.rules), t.teams, t.rules),
    rows,
  );
});
test('rank scan reorders teams and applies custom kill and placement rules', () => {
  const { t } = lobby();
  t.rules.kill = 2;
  t.rules.placement = [10, 7];
  const { draft } = scanScores('2 Beta 3\n1 Alpha 5', t, 'rank');
  assert.deepEqual(
    parseMatchPaste(draft, t.teams, t.rules).map((r) => r.totalPoints),
    [20, 13],
  );
});
test('conflicting OCR values never become a confirmed score', () => {
  const { t } = lobby();
  for (const text of [
    '1 Alpha 3\n1 Beta 1',
    '1 Alpha 3\n2 Alpha 1',
    '1 Unknown 9',
  ]) {
    const result = scanScores(text, t, 'rank');
    assert.equal(result.found, 0);
    assert.throws(() => parseMatchPaste(result.draft, t.teams, t.rules));
  }
});
test('scanning a full leaderboard extracts the total and winner', () => {
  const { t } = lobby();
  const { draft } = scanScores(
    '01 Alpha 1 12 5 17\n02 Beta 0 9 3 12',
    t,
    'board',
  );
  assert.deepEqual(
    parseMatchPaste(draft, t.teams, t.rules),
    parseMatchPaste('17,5,1\n12,3', t.teams, t.rules),
  );
});
test('player scans sum kills but require explicit totals', () => {
  const { t } = lobby();
  const { draft } = scanScores('Asha 3\nLina 2\nRavi 1', t, 'players');
  assert.match(draft, /Alpha \|  \| 5/);
  assert.throws(() => parseMatchPaste(draft, t.teams, t.rules));
});
test('total scan accepts a win and reports unmatched lines', () => {
  const { t } = lobby();
  const result = scanScores(
    'Team Total Kills\nAlpha 17 5 1\nBeta 12 3',
    t,
    'totals',
  );
  assert.equal(result.found, 2);
  assert.equal(result.unread.length, 1);
  assert.equal(parseMatchPaste(result.draft, t.teams, t.rules)[0].win, 1);
});
function fakeDb(results) {
  const writes = [],
    filters = [];
  const db = {
    from() {
      return this;
    },
    insert(x) {
      writes.push(x);
      return this;
    },
    update(x) {
      writes.push(x);
      return this;
    },
    eq(k, v) {
      filters.push([k, v]);
      return this;
    },
    select() {
      return this;
    },
    async maybeSingle() {
      return results.shift();
    },
  };
  return { db, writes, filters };
}
test('queued cloud saves use the latest revision and coalesce changes', async () => {
  const { db, writes, filters } = fakeDb([
    { data: { revision: 1 } },
    { data: { revision: 2 } },
  ]);
  const writer = cloudWriter(db, { id: 'u' }, 0, () => {});
  const run = writer.save({ n: 1 });
  writer.save({ n: 2 });
  writer.save({ n: 3 });
  await run;
  assert.deepEqual(
    writes.map((x) => x.payload.n),
    [1, 3],
  );
  assert.deepEqual(filters, [
    ['owner_id', 'u'],
    ['revision', 1],
  ]);
});
test('conflicting cloud edits block further automatic writes', async () => {
  const { db, writes } = fakeDb([{ data: null }]);
  let status;
  const writer = cloudWriter(db, { id: 'u' }, 2, (x) => (status = x));
  await writer.save({ n: 1 });
  await writer.save({ n: 2 });
  assert.equal(writer.blocked, true);
  assert.equal(status, 'Sync conflict');
  assert.equal(writes.length, 1);
});
test('transient cloud failure can be retried without advancing revision', async () => {
  const { db, filters } = fakeDb([
    { error: { code: '503' } },
    { data: { revision: 6 } },
  ]);
  let status;
  const writer = cloudWriter(db, { id: 'u' }, 5, (x) => (status = x));
  await writer.save({});
  assert.equal(status, 'Sync failed');
  await writer.save({});
  assert.equal(status, 'Synced');
  assert.deepEqual(
    filters.filter(([k]) => k === 'revision').map(([, n]) => n),
    [5, 5],
  );
});
