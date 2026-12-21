import { score, standings } from './core.mjs';
import { matchTemplate, nextMatch } from './workflow.mjs';
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const action = (label, act, primary = false, extra = '') =>
  '<button type="button" class="btn ' +
  (primary ? 'primary' : '') +
  '" data-action="' +
  act +
  '" ' +
  extra +
  '>' +
  esc(label) +
  '</button>';
const today = () => {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const field = (label, name, value, type = 'text', extra = '') =>
  '<label class="field">' +
  esc(label) +
  '<input name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  extra +
  '></label>';
export const locked = (t) => !!(t.workflowLocked || t.matches.length);
export function setupView(t, isNew = false) {
  const frozen = !isNew && locked(t),
    roster = isNew ? '' : t.teams.map((x) => x.name).join('\n');
  if (frozen)
    return (
      '<div class="pagehead"><div><h1>Tournament setup</h1><p class="sub">The roster and match count are locked for this tournament.</p></div>' +
      action('New tournament', 'new-tournament', true) +
      '</div>' +
      '<section class="panel pad"><h2>' +
      esc(t.name) +
      '</h2><p class="muted">' +
      t.teams.length +
      ' teams · ' +
      t.planned +
      ' matches · ' +
      t.rules.kill +
      ' points per kill</p>' +
      rosterList(t.teams) +
      '<div class="dialogfoot">' +
      action('Enter match results', 'process', true) +
      '</div></section>'
    );
  return (
    '<div class="pagehead"><div><h1>Tournament setup</h1><p class="sub">Set the roster and match count before starting.</p></div></div>' +
    '<form id="setup-form" class="panel pad cards"><div class="formgrid">' +
    field(
      'Tournament name (all lobbies)',
      'name',
      isNew ? '' : t.name,
      'text',
      'required maxlength="90" placeholder="NEXSI Daily Scrims"',
    ) +
    field(
      'Lobby name',
      'lobbyName',
      isNew ? 'Lobby 1' : t.lobbyName || 'Lobby 1',
      'text',
      'required maxlength="32"',
    ) +
    field(
      'Number of matches',
      'planned',
      isNew ? 6 : t.planned,
      'number',
      'min="1" max="1000" required',
    ) +
    field(
      'Points per kill',
      'kill',
      isNew ? 1 : t.rules.kill,
      'number',
      'min="0" step="0.1" required',
    ) +
    field(
      'Tournament date',
      'date',
      isNew ? today() : t.date || today(),
      'date',
      'required',
    ) +
    field(
      'Placement points by rank (for screenshot scoring)',
      'placement',
      (isNew ? [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0] : t.rules.placement).join(
        ', ',
      ),
      'text',
      'required',
    ) +
    '</div>' +
    '<label class="field">Shortlisted teams, in slot order<textarea name="teams" id="setup-teams" rows="8" required placeholder="NEXSI ESPORTS&#10;TAMIL KINGS&#10;DARK KNIGHTS">' +
    esc(roster) +
    '</textarea></label>' +
    '<div class="row between"><span class="muted" id="team-count"></span><span class="muted">One team per line. Numbered lists also work.</span></div>' +
    '<div id="roster-preview"></div><p class="danger" id="setup-error" role="alert"></p>' +
    '<div class="row"><button class="btn" name="intent" value="draft">Save draft</button><button class="btn primary" name="intent" value="start">Start tournament</button></div></form>'
  );
}
export function rosterList(teams) {
  return (
    '<div class="slot-list">' +
    teams
      .map(
        (x, i) =>
          '<div class="slot"><span>' +
          String(i + 1).padStart(2, '0') +
          '</span><b>' +
          esc(x.name) +
          '</b></div>',
      )
      .join('') +
    '</div>'
  );
}
export function entryView(t, n, draft = null) {
  if (!locked(t) || !t.teams.length)
    return (
      '<div class="panel pad"><h1>Match entry</h1><p class="muted">Set up and start a tournament first.</p>' +
      action('Open setup', 'setup', true) +
      '</div>'
    );
  const next = nextMatch(t),
    number = n || next || Math.max(1, ...t.matches.map((m) => m.number));
  const old = t.matches.find((m) => m.number === number);
  const options = Array.from(
    { length: Number(t.planned) },
    (_, i) => i + 1,
  ).filter((i) => i === next || t.matches.some((m) => m.number === i));
  return (
    '<div class="pagehead"><div><h1>Match entry</h1><p class="sub">' +
    esc(t.name) +
    ' / ' +
    esc(t.lobbyName) +
    ' · ' +
    t.matches.length +
    ' of ' +
    t.planned +
    ' matches saved</p></div></div>' +
    '<section class="panel pad row between scanbar"><div><h2>Screenshot reader</h2><p class="muted">Extract scores on this device, then review each team.</p></div>' +
    action('Scan screenshots', 'scan', true) +
    '</section>' +
    '<div class="panel pad cards"><label class="field">Match<select class="control" id="entry-number">' +
    options
      .map(
        (i) =>
          '<option value="' +
          i +
          '" ' +
          (i === number ? 'selected' : '') +
          '>Match ' +
          i +
          (t.matches.some((m) => m.number === i) ? ' · Saved' : ' · Next') +
          '</option>',
      )
      .join('') +
    '</select></label>' +
    '<p class="muted">One line per slot in shortlist order. Enter <b>total points, kills</b> and add <b>, 1</b> for the winner. Totals include kill points.</p>' +
    '<form id="entry-form" data-number="' +
    number +
    '" class="cards"><label class="field">Match ' +
    number +
    ' results<textarea id="entry-text" name="results" rows="8" required placeholder="17, 5&#10;12, 3">' +
    esc(draft ?? matchTemplate(t.teams, old?.rows || [], t.rules)) +
    '</textarea></label>' +
    '<div class="row"><button type="button" class="btn" data-action="fill-template">Insert team template</button><button type="button" class="btn" data-action="clear-entry">Clear box</button></div>' +
    '<div id="entry-preview"></div><p id="entry-error" class="danger" role="alert"></p><button class="btn primary" type="submit">' +
    (old ? 'Save correction' : 'Confirm match ' + number) +
    '</button></form></div>' +
    '<section class="panel pad sectiongap"><h2>Shortlist order</h2>' +
    rosterList(t.teams) +
    '</section>'
  );
}
export function previewRows(rows, t) {
  return (
    '<div class="tablewrap"><table><thead><tr><th>Slot</th><th>Team</th><th>Points</th><th>Kills</th><th>Win</th></tr></thead><tbody>' +
    rows
      .map(
        (r, i) =>
          '<tr><td>' +
          (i + 1) +
          '</td><td>' +
          esc(t.teams[i].name) +
          '</td><td class="points">' +
          r.totalPoints +
          '</td><td>' +
          r.kills +
          '</td><td>' +
          r.win +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div>'
  );
}
export function commandDashboard(t, table) {
  const next = nextMatch(t),
    started = locked(t),
    count = t.matches.length,
    ranks = standings(t.teams, t.matches, t.rules);
  const percent = Math.min(
    100,
    Math.round((count / Math.max(1, t.planned)) * 100),
  );
  return (
    '<div class="pagehead"><div><h1>Dashboard</h1><p class="sub">Tournament control center</p></div><div class="row">' +
    action('Switch tournament', 'switch') +
    action('New tournament', 'new-tournament', true) +
    '</div></div>' +
    '<section class="hero"><img class="hero-logo" src="/nexsi-logo.png" alt="NEXSI emblem"><div class="hero-text"><div class="eyebrow"><span class="dot"></span> Tournament workspace</div><h2>' +
    esc(t.name) +
    '</h2><p>' +
    t.teams.length +
    ' teams · ' +
    t.planned +
    ' planned matches</p>' +
    action(
      started
        ? next
          ? 'Enter match ' + next
          : 'View final standings'
        : 'Set up tournament',
      started ? (next ? 'process' : 'standings') : 'setup',
      true,
    ) +
    '</div></section>' +
    '<div class="metrics"><div class="metric"><div class="label">Teams</div><strong>' +
    t.teams.length +
    '</strong><small>Shortlisted in order</small></div><div class="metric"><div class="label">Matches saved</div><strong>' +
    count +
    ' / ' +
    t.planned +
    '</strong><small>' +
    percent +
    '% complete</small></div><div class="metric"><div class="label">Next match</div><strong>' +
    (started ? next || 'Done' : '—') +
    '</strong><small>Sequential entry</small></div><div class="metric"><div class="label">Leader</div><strong title="' +
    esc(ranks[0]?.name || '—') +
    '">' +
    esc(count ? ranks[0]?.name || '—' : '—') +
    '</strong><small>Overall standings</small></div></div>' +
    '<section class="panel"><div class="panelhead"><div><h2>Match progress</h2><p>Roster and match count are fixed once started.</p></div><span class="badge">' +
    (started ? (next ? 'In progress' : 'Complete') : 'Setup') +
    '</span></div><div class="pad"><div class="progress-track"><i style="width:' +
    percent +
    '%"></i></div><div class="row sectiongap">' +
    action(started ? 'View setup' : 'Edit setup', 'setup') +
    action('Overall standings', 'standings') +
    action('Point table studio', 'studio') +
    (count
      ? '<button class="btn danger" data-action="reset-scores">Reset scores</button>'
      : '') +
    (t.scoreResetBackup
      ? '<button class="btn" data-action="restore-scores">Restore reset scores</button>'
      : '') +
    '</div></div></section>' +
    '<section class="panel sectiongap"><div class="panelhead"><div><h2>Overall standings</h2><p>Updates after every confirmed match</p></div></div>' +
    (count
      ? table(ranks)
      : '<div class="empty">Standings will appear after the first match.</div>') +
    '</section>'
  );
}

export function studioScoreEditor(t, selected = '') {
  const matches = t.matches.slice().sort((a, b) => b.number - a.number);
  const match = matches.find((m) => m.id === selected) || matches[0];
  const intro =
    '<section class="panel pad sectiongap"><h2>Manual score editor</h2><p class="muted">Edit a saved match to update the studio preview and cumulative standings.</p>';
  if (!match)
    return (
      intro +
      '<p class="muted">Save a match first to edit its scores.</p>' +
      action('Enter match', 'process', true) +
      '</section>'
    );
  const teams = t.teams.filter((team) =>
    match.rows.some((r) => r.teamId === team.id),
  );
  return (
    intro +
    '<label class="field">Match to edit<select id="studio-score-match" class="control">' +
    matches
      .map(
        (m) =>
          '<option value="' +
          esc(m.id) +
          '" ' +
          (m.id === match.id ? 'selected' : '') +
          '>Match ' +
          m.number +
          '</option>',
      )
      .join('') +
    '</select></label>' +
    '<form id="studio-score-form" data-id="' +
    esc(match.id) +
    '"><div class="tablewrap"><table><thead><tr><th>Team</th><th>Total points</th><th>Kills</th><th>Win</th></tr></thead><tbody>' +
    teams
      .map((team, i) => {
        const r = match.rows.find((x) => x.teamId === team.id),
          v = score(r, t.rules);
        return (
          '<tr><td>' +
          esc(team.name) +
          '</td><td><input class="control score-input" aria-label="' +
          esc(team.name) +
          ' total points" name="points' +
          i +
          '" type="number" min="0" step="any" required value="' +
          v.tp +
          '"></td>' +
          '<td><input class="control score-input" aria-label="' +
          esc(team.name) +
          ' kills" name="kills' +
          i +
          '" type="number" min="0" step="1" required value="' +
          r.kills +
          '"></td>' +
          '<td><input type="checkbox" aria-label="' +
          esc(team.name) +
          ' win" name="win' +
          i +
          '" ' +
          (v.wins ? 'checked' : '') +
          '></td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div><div class="row sectiongap"><button class="btn primary" type="submit">Save score edits</button><button class="btn" type="reset">Reset unsaved edits</button></div><p id="studio-score-error" class="danger" role="alert"></p></form></section>'
  );
}
