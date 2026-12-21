import {
  orderedNames,
  parseMatchPaste,
  matchTemplate,
  nextMatch,
  saveMatchRows,
  resetResults,
  restoreResults,
} from '../public/workflow.mjs';
import {
  setupView,
  entryView,
  previewRows,
  locked,
  rosterList,
  studioScoreEditor,
} from '../public/simple-ui.mjs';
import { recognizeImages } from '../public/ocr-client.mjs';
import { defaultRules, normalize, standings } from '../public/core.mjs';
import { uid, demo } from '../public/demo.mjs';
import {
  group,
  siblings,
  addLobby,
  emptyWorkspace,
  validateWorkspace,
  socialUrl,
} from './workspace.mjs';
import { connect, cloudWriter, readCloud } from './cloud.mjs';
import { scanScores } from './scan.mjs';
import { paint } from './poster.mjs';
const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  trophy:
    '<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v5m-5 2h10"/>',
  users:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 5 5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  chart: '<path d="M4 20h17M7 17v-5m5 5V7m5 10V4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  sliders:
    '<path d="M4 6h10m4 0h2M4 12h3m4 0h9M4 18h10m4 0h2"/><circle cx="16" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  settings:
    '<circle cx="12" cy="12" r="4"/><path d="m10 3 4 0 1 3 3 1 3 3-2 3 1 4-4 1-3 3-3-2-4 1-1-4-3-3 2-3-1-4 4-1z"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  spark:
    '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
};
const icon = (n) =>
  '<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">' +
  (paths[n] || paths.grid) +
  '</svg></span>';
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
let timer;
function toast(s) {
  const e = document.querySelector('#toast');
  e.textContent = s;
  e.style.display = 'block';
  clearTimeout(timer);
  timer = setTimeout(() => (e.style.display = 'none'), 3500);
}
function button(label, action, cls = '', ic = '') {
  return (
    '<button class="btn ' +
    cls +
    '" data-action="' +
    action +
    '">' +
    (ic ? icon(ic) : '') +
    esc(label) +
    '</button>'
  );
}
function head(title, desc, actions = '') {
  return (
    '<div class="pagehead"><div><h1>' +
    esc(title) +
    '</h1><p class="sub">' +
    esc(desc) +
    '</p></div><div class="row">' +
    actions +
    '</div></div>'
  );
}
function download(blob, name) {
  const u = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function pdfFromJpeg(bytes, w, h) {
  const enc = new TextEncoder(),
    parts = [],
    offsets = [0];
  let length = 0;
  const add = (x) => {
    const b = typeof x === 'string' ? enc.encode(x) : x;
    parts.push(b);
    length += b.length;
  };
  add('%PDF-1.4\n');
  const obj = (n, s) => {
    offsets[n] = length;
    add(n + ' 0 obj\n' + s + '\nendobj\n');
  };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(
    3,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
      w +
      ' ' +
      h +
      '] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>',
  );
  offsets[4] = length;
  add(
    '4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' +
      w +
      ' /Height ' +
      h +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      bytes.length +
      ' >>\nstream\n',
  );
  add(bytes);
  add('\nendstream\nendobj\n');
  const stream = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im Do Q';
  obj(
    5,
    '<< /Length ' +
      enc.encode(stream).length +
      ' >>\nstream\n' +
      stream +
      '\nendstream',
  );
  const x = length;
  add('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++)
    add(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF');
  return new Blob(parts, { type: 'application/pdf' });
}
const modal = document.querySelector('#modal');
function dialog(title, body, submit, handler, wide = false) {
  modal.style.width = wide ? 'min(1000px,96vw)' : 'min(580px,94vw)';
  modal.innerHTML =
    '<form id="dialog-form"><h2>' +
    esc(title) +
    '</h2>' +
    body +
    '<div class="dialogfoot"><button type="button" class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit">' +
    esc(submit) +
    '</button></div><p id="form-error" class="danger" role="alert"></p></form>';
  modal.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const result = await handler(new FormData(e.target), e.target);
      if (result !== false) modal.close();
    } catch (err) {
      modal.querySelector('#form-error').textContent =
        err.message || 'Unable to save.';
    }
  };
  if (!modal.open) modal.showModal();
}
function field(label, name, value = '', type = 'text', extra = '') {
  return (
    '<label class="field">' +
    esc(label) +
    '<input type="' +
    type +
    '" name="' +
    name +
    '" value="' +
    esc(value) +
    '" ' +
    extra +
    '></label>'
  );
}
const $ = (sel) => document.querySelector(sel);
const nav = [
  [
    'Workspace',
    [
      ['Dashboard', 'grid'],
      ['Tournaments', 'trophy'],
      ['Lobbies', 'layers'],
      ['Tournament setup', 'sliders'],
    ],
  ],
  [
    'Scoring',
    [
      ['Match entry', 'target'],
      ['Match history', 'clock'],
      ['Overall standings', 'chart'],
      ['Point table studio', 'image'],
    ],
  ],
  ['Account', [['Settings', 'settings']]],
];
const guestKey = 'nexsi-v1',
  entryDrafts = new Map();
let state,
  client,
  user,
  writer,
  sync = 'Local only',
  page = 'Dashboard',
  entryNumber = null,
  setupNew = false,
  studioEditMatch = '',
  lastLocal = null;
let exportMode = 'overall',
  exportMatch = '',
  dimensions = '1080x1350',
  customW = 1080,
  customH = 1080,
  theme = 'Gold',
  format = 'PNG',
  posterPage = 0;
const active = () => state.tournaments.find((x) => x.id === state.active);
const rooms = () => siblings(state, active());
const backup = () =>
  download(
    new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
    'nexsi-workspace.json',
  );
const unsaved = () =>
  [
    'Sync conflict',
    'Sync failed',
    'Syncing…',
    'Local save failed',
    'Local conflict',
  ].includes(sync);
window.addEventListener('beforeunload', (e) => {
  if (unsaved()) {
    e.preventDefault();
    e.returnValue = true;
  }
});
function updateStatus(value) {
  sync = value;
  const badge = $('#sync');
  if (badge) {
    badge.textContent = value;
    badge.classList.toggle('danger', unsaved());
  }
  const alert = $('#sync-alert');
  if (alert)
    alert.innerHTML =
      unsaved() && sync !== 'Syncing…'
        ? '<div class="item row danger">Unsaved changes. Download a backup before reloading. ' +
          button('Backup', 'backup') +
          (sync === 'Sync failed' ? button('Retry', 'retry') : '') +
          button('Reload', 'reload') +
          '</div>'
        : '';
}
function save() {
  validateWorkspace(state);
  if (writer) {
    writer.save(state);
    return !writer.blocked;
  }
  try {
    if (localStorage.getItem(guestKey) !== lastLocal) {
      updateStatus('Local conflict');
      return false;
    }
    const next = JSON.stringify(state);
    localStorage.setItem(guestKey, next);
    lastLocal = next;
    updateStatus('Local only');
    return true;
  } catch {
    updateStatus('Local save failed');
    return false;
  }
}
function commit(message) {
  const ok = save();
  render();
  if (!ok) toast('Changes are in memory only. Download a backup.');
  else if (message)
    toast(user ? 'Workspace updated. Check sync status.' : message);
}
function confirmAction(title, desc, fn) {
  dialog(title, '<p class="muted">' + esc(desc) + '</p>', 'Confirm', () => {
    fn();
    commit('Changes saved.');
  });
}
function go(p, options = {}) {
  setupNew = !!options.new;
  entryNumber = options.number ?? null;
  page = p;
  render();
  window.scrollTo(0, 0);
}
function switchTo(id) {
  if (!state.tournaments.some((x) => x.id === id)) return;
  state.active = id;
  entryNumber = null;
  studioEditMatch = '';
  exportMatch = '';
  exportMode = 'overall';
  posterPage = 0;
  page = 'Dashboard';
  setupNew = false;
  if (user) render();
  else commit();
}
function account() {
  const help = user
    ? 'Your workspace syncs after each save. Reload to see changes from another device.'
    : 'This browser stores your guest scores separately. Export a backup before clearing site data.';
  return (
    '<section class="panel pad sectiongap cards"><div class="row between"><h2>' +
    (user ? esc(user.email) : 'Guest workspace') +
    '</h2><span class="badge">' +
    esc(sync) +
    '</span></div><p class="muted">' +
    help +
    '</p><div class="row">' +
    (user
      ? button('Refresh cloud', 'reload') +
        button('Import guest data', 'import-guest') +
        button('Sign out', 'sign-out')
      : client
        ? button('Sign in with Google', 'login', 'primary')
        : '<span class="muted">Cloud sign-in requires Supabase configuration on the host.</span>') +
    '</div></section>'
  );
}
async function start() {
  try {
    ({ client, user } = await connect());
    if (user) {
      const record = await readCloud(client, user);
      state = record ? validateWorkspace(record.payload) : emptyWorkspace();
      writer = cloudWriter(client, user, record?.revision ?? 0, updateStatus);
      sync = record ? 'Synced' : 'Cloud ready';
    } else {
      lastLocal = localStorage.getItem(guestKey);
      state = lastLocal
        ? validateWorkspace(JSON.parse(lastLocal))
        : emptyWorkspace();
    }
    if (client)
      client.auth.onAuthStateChange((event, session) => {
        if (event !== 'INITIAL_SESSION' && session?.user?.id !== user?.id) {
          if (unsaved()) {
            writer = null;
            updateStatus('Sync conflict');
            $('#app').innerHTML =
              '<div class="pad">Account changed. Download your pending edits before reloading. ' +
              button('Download backup', 'backup') +
              button('Reload', 'reload') +
              '</div>';
            modal.close();
            return;
          }
          location.reload();
        }
      });
    render();
  } catch {
    $('#app').innerHTML =
      '<div class="pad"><h1>Workspace unavailable</h1><p>Check your connection, cloud setup or saved data. No scores have been replaced.</p><div class="row">' +
      button('Retry', 'reload') +
      (client ? button('Sign out', 'sign-out') : '') +
      (lastLocal ? button('Download original data', 'original') : '') +
      '</div></div>';
  }
}
function table(rows, limit = Infinity) {
  if (!rows.length)
    return '<div class="empty">Add teams to your lobby to get started.</div>';
  return (
    '<div class="tablewrap"><table class="ranks"><thead><tr><th>Rank</th><th>Team</th><th>Booyah</th><th>Pos</th><th>Elim</th><th>Total</th></tr></thead><tbody>' +
    rows
      .slice(0, limit)
      .map(
        (r, i) =>
          '<tr><td><span class="rank r' +
          (i + 1) +
          '">' +
          String(i + 1).padStart(2, '0') +
          '</span></td><td class="team-name">' +
          esc(r.name) +
          '</td>' +
          [r.wins, r.pp, r.kp, r.tp]
            .map(
              (x) =>
                '<td class="' + (x === 0 ? 'zero' : '') + '">' + x + '</td>',
            )
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div>'
  );
}
function dashboard(t) {
  const count = t.matches.length,
    next = nextMatch(t),
    started = locked(t),
    ranks = standings(t.teams, t.matches, t.rules);
  const metrics = [
    ['users', 'Teams', t.teams.length],
    ['layers', 'Matches', count + ' / ' + t.planned],
    ['target', 'Eliminations', ranks.reduce((n, x) => n + x.kills, 0)],
    ['trophy', 'Leader', count ? ranks[0]?.name : '—'],
  ];
  const caption = started ? (next ? 'In progress' : 'Complete') : 'Setup';
  return (
    '<div class="pagehead"><h1>Dashboard</h1><div class="row">' +
    button('New tournament', 'new-tournament', '', 'plus') +
    '</div></div>' +
    '<section class="hero"><div class="crest"><img src="/nexsi-logo.png" alt="NEXSI emblem"></div><div class="hero-text"><div class="eyebrow"><span class="dot"></span>Free Fire &nbsp; / &nbsp; ' +
    esc(t.lobbyName) +
    ' &nbsp; / &nbsp; ' +
    caption +
    '</div><h2>' +
    esc(t.name) +
    '</h2><p>' +
    (t.date ? esc(t.date) + ' &nbsp; · &nbsp; ' : '') +
    t.planned +
    ' matches &nbsp; · &nbsp; ' +
    t.rules.kill +
    ' point' +
    (t.rules.kill === 1 ? '' : 's') +
    ' per kill</p><div class="row">' +
    button(
      started
        ? next
          ? 'Enter match ' + next
          : 'View final standings'
        : 'Set up tournament',
      started ? (next ? 'process' : 'standings') : 'setup',
      'primary',
      'arrow',
    ) +
    button('Manage lobbies', 'rooms') +
    '</div></div></section>' +
    '<div class="metrics">' +
    metrics
      .map(
        ([ic, label, v]) =>
          '<div class="metric"><div class="label">' +
          icon(ic) +
          label +
          '</div><strong title="' +
          esc(v) +
          '">' +
          esc(v) +
          '</strong></div>',
      )
      .join('') +
    '</div>' +
    '<div class="overview"><section class="panel"><div class="panelhead"><h2>Overall standings</h2>' +
    button('Point table studio', 'studio', 'linkbtn', 'download') +
    '</div>' +
    (count
      ? table(ranks, 6) +
        (ranks.length > 6
          ? '<div class="pad">' +
            button('View all teams', 'standings') +
            '</div>'
          : '')
      : '<div class="empty"><div class="empty-icon">' +
        icon('chart') +
        '</div><b>No scores yet</b><p>Confirm your first match to see the rankings.</p>' +
        button(
          started ? 'Enter match 1' : 'Open setup',
          started ? 'process' : 'setup',
        ) +
        '</div>') +
    '</section>' +
    '<section class="panel"><div class="panelhead"><h2>Match progress</h2><span class="badge">' +
    caption +
    '</span></div><div class="pad cards"><div class="row between"><b>' +
    count +
    ' of ' +
    t.planned +
    ' saved</b><span class="muted">' +
    Math.round((100 * count) / t.planned) +
    '%</span></div><div class="progress-track"><i style="width:' +
    (100 * count) / t.planned +
    '%"></i></div>' +
    button(started ? 'View roster' : 'Edit roster', 'setup', 'quick', 'users') +
    button('Match history', 'history', 'quick', 'clock') +
    (count ? button('Reset scores', 'reset-scores', 'linkbtn danger') : '') +
    (t.scoreResetBackup
      ? button('Restore reset scores', 'restore-scores')
      : '') +
    '</div></section></div>'
  );
}
function listing(lobbies) {
  const t = active();
  const list = lobbies ? [t] : state.tournaments.filter((x) => !x.groupId);
  return (
    head(
      page,
      lobbies
        ? 'Each lobby has its own teams, matches and standings.'
        : 'Open a lobby to manage its scores.',
      lobbies
        ? button('Add lobby', 'new-lobby', 'primary', 'plus')
        : button('New tournament', 'new-tournament', 'primary', 'plus'),
    ) +
    '<div class="cards">' +
    list
      .map(
        (root) =>
          '<section class="panel"><div class="panelhead"><h2>' +
          esc(root.name) +
          '</h2><span class="badge">' +
          siblings(state, root).length +
          ' ' +
          (siblings(state, root).length === 1 ? 'lobby' : 'lobbies') +
          '</span></div><div class="pad cards">' +
          siblings(state, root)
            .map(
              (x) =>
                '<div class="item row between"><div><b>' +
                esc(x.lobbyName) +
                '</b><p class="muted">' +
                x.teams.length +
                ' teams · ' +
                x.matches.length +
                ' / ' +
                x.planned +
                ' saved</p></div><button class="btn" data-action="switch-to" data-id="' +
                esc(x.id) +
                '">' +
                (x.id === t.id ? 'Open active' : 'Switch') +
                '</button></div>',
            )
            .join('') +
          '</div></section>',
      )
      .join('') +
    '</div>'
  );
}
function render() {
  const t = active();
  $('#app').innerHTML =
    '<div class="shell"><aside class="sidebar"><div class="brand"><a href="/welcome.html" title="NEXSI home" class="crest"><img src="/nexsi-logo.png" alt="NEXSI home"></a><div><strong>NEXSI</strong><small>ESPORTS</small></div></div><nav class="nav">' +
    nav
      .map(
        ([g, items]) =>
          '<div class="group">' +
          g +
          '</div>' +
          items
            .map(
              ([n, i]) =>
                '<button class="' +
                (page === n ? 'active' : '') +
                '" data-nav="' +
                esc(n) +
                '">' +
                icon(i) +
                esc(n) +
                '</button>',
            )
            .join(''),
      )
      .join('') +
    '</nav><div class="sidefoot"><a href="' +
    esc(state.social.instagram) +
    '" target="_blank" rel="noopener">' +
    esc(state.social.handle) +
    '</a>' +
    (state.social.discord
      ? '<a href="' +
        esc(state.social.discord) +
        '" target="_blank" rel="noopener">Discord</a>'
      : '') +
    '</div></aside><button aria-label="Close navigation" class="shade" data-action="menu"></button>' +
    '<main class="main"><header class="topbar"><div class="row"><button class="btn mobilemenu" data-action="menu" aria-label="Open navigation">' +
    icon('menu') +
    '</button><button data-action="switch" class="crumb">' +
    esc(t.name) +
    '</button><span class="slash">/</span><select aria-label="Active lobby" id="lobby">' +
    rooms()
      .map(
        (x) =>
          '<option value="' +
          esc(x.id) +
          '" ' +
          (x.id === t.id ? 'selected' : '') +
          '>' +
          esc(x.lobbyName) +
          '</option>',
      )
      .join('') +
    '</select></div><div class="topright"><button id="sync" data-nav="Settings"></button>' +
    (!user && client
      ? button('Sign in', 'login')
      : '<button class="avatar" aria-label="Account settings" data-nav="Settings">' +
        esc((user?.email || 'N')[0].toUpperCase()) +
        '</button>') +
    '</div></header><div class="content"><div id="sync-alert"></div>' +
    view(t) +
    '</div></main></div>';
  updateStatus(sync);
  updateSetupPreview();
  updateEntryPreview();
  if ($('#poster')) initPoster();
}
function view(t) {
  switch (page) {
    case 'Dashboard':
      return dashboard(t);
    case 'Tournament setup':
      return (
        setupView(t, setupNew) +
        (!setupNew && t.teams.length
          ? '<div class="sectiongap">' +
            button('Player names for OCR', 'players') +
            '</div>'
          : '')
      );
    case 'Tournaments':
    case 'Lobbies':
      return listing(page === 'Lobbies');
    case 'Match entry':
      return entryView(
        t,
        entryNumber,
        entryDrafts.get(
          t.id +
            ':' +
            (entryNumber ||
              nextMatch(t) ||
              Math.max(1, ...t.matches.map((m) => m.number))),
        ) ?? null,
      );
    case 'Overall standings':
      return (
        head(
          page,
          t.lobbyName +
            ' · ' +
            t.matches.length +
            ' matches. Elim shows kill points. Pos includes adjustments.',
          button('Export graphic', 'studio', 'primary', 'download'),
        ) +
        '<section class="panel">' +
        (t.matches.length
          ? table(standings(t.teams, t.matches, t.rules))
          : '<div class="empty">Save a match to see standings.</div>') +
        '</section>'
      );
    case 'Match history':
      return (
        head(
          page,
          'Review or correct saved results.',
          button('Enter next match', 'process', 'primary', 'spark'),
        ) +
        '<section class="panel pad cards">' +
        (t.matches.length
          ? t.matches
              .slice()
              .sort((a, b) => a.number - b.number)
              .map(
                (m) =>
                  '<div class="item row between"><div><b>Match ' +
                  m.number +
                  '</b><p class="muted">' +
                  esc(m.date || '') +
                  ' · ' +
                  m.rows.length +
                  ' teams</p></div><button class="btn" data-action="edit-match" data-id="' +
                  esc(m.id) +
                  '">Review / correct</button></div>',
              )
              .join('')
          : '<p class="muted">No matches saved yet.</p>') +
        '</section>'
      );
    case 'Point table studio':
      return studioView();
    case 'Settings':
      return (
        settingsView() +
        account() +
        '<div class="sectiongap">' +
        button('Open sample tournament', 'load-demo') +
        '</div>'
      );
  }
}
function settingsView() {
  return (
    head('Settings', 'Manage social links and workspace backups.') +
    '<form id="settings-form" class="panel pad"><div class="formgrid"><label class="field full">Discord invite URL<input name="discord" type="url" placeholder="https://discord.gg/..." value="' +
    esc(state.social.discord) +
    '"></label><label class="field">Instagram profile URL<input name="instagram" type="url" required value="' +
    esc(state.social.instagram) +
    '"></label><label class="field">Instagram handle<input name="handle" required value="' +
    esc(state.social.handle) +
    '"></label></div><div class="dialogfoot"><button class="btn primary">Save settings</button></div></form>' +
    '<div class="panel pad sectiongap"><h2>Workspace backup</h2><p class="muted">Download or restore your current tournaments across all lobbies.</p><div class="row">' +
    button('Download backup', 'backup', '', 'download') +
    '<label class="btn">Restore backup<input id="restore" type="file" accept="application/json" hidden></label></div></div>'
  );
}
function studioView() {
  const t = active();
  return (
    head(
      page,
      t.lobbyName + ' · Elim shows kill points. Pos includes adjustments.',
    ) +
    '<div class="grid"><div class="panel pad"><div class="row between"><div><h2 style="margin:0">Live preview</h2><p class="muted">Rendered from confirmed scores</p></div><span class="badge">NEXSI Studio</span></div><div class="preview"><canvas id="poster" style="width:100%;height:auto;display:block"></canvas></div></div>' +
    '<div class="panel pad"><h2>Export settings</h2><div class="cards"><label class="field">Standings<select id="mode" class="control"><option value="overall">Overall standings</option><option value="match">Match standings</option><option value="final">Final standings</option></select></label>' +
    '<label class="field">Match<select id="export-match" class="control"><option value="">Latest match</option>' +
    t.matches
      .slice()
      .sort((a, b) => b.number - a.number)
      .map(
        (m) =>
          '<option value="' + esc(m.id) + '">Match ' + m.number + '</option>',
      )
      .join('') +
    '</select></label>' +
    '<label class="field">Theme<select id="theme"><option>Gold</option><option>Ice blue</option><option>Crimson</option></select></label><label class="field">Dimensions<select id="dimensions" class="control"><option>1080x1080</option><option>1080x1350</option><option>1080x1920</option><option>1920x1080</option><option value="custom">Custom</option></select></label>' +
    '<div class="formgrid"><label class="field">Width<input id="cw" type="number" min="600" max="5000" value="1080"></label><label class="field">Height<input id="ch" type="number" min="600" max="5000" value="1080"></label></div>' +
    '<label class="field">Export page<select id="poster-page"></select></label><label class="field">Format<select id="format" class="control"><option>PNG</option><option>JPG</option><option>PDF</option></select></label>' +
    button('Download graphic', 'download-poster', 'primary', 'download') +
    '</div></div></div>' +
    studioScoreEditor(t, studioEditMatch)
  );
}
function scanDialog(t) {
  const box = $('#entry-text');
  let draft,
    urls = [];
  dialog(
    'Scan screenshots',
    '<div class="cards"><p class="muted">Choose up to 6 cropped images of one match. Images stay on this device. Check the layout and all suggested numbers.</p><label class="field">Column order<select id="layout"><option value="rank">Rank · Team · Kills</option><option value="totals">Team · Total · Kills · Optional win</option><option value="board">Rank · Team · Booyah · Pos · Kills · Total</option><option value="players">Player · Kills (fill totals separately)</option></select></label><label class="field">Screenshots<input id="images" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><div id="status" role="status"></div><div id="shots"></div><label class="field">Recognized text<textarea id="raw" rows="5" placeholder="Correct the OCR text here or paste lines manually"></textarea></label><div class="muted" id="report"></div><label class="field">Proposed draft<textarea readonly id="proposed" rows="6"></textarea></label><p class="muted">Using this draft replaces the current entry box. Review the result before confirming the match.</p></div>',
    'Use draft',
    () => {
      if (!draft?.found)
        throw Error('No roster matches yet. Check the layout and team names.');
      box.value = draft.draft;
      box.dispatchEvent(new Event('input', { bubbles: true }));
    },
    true,
  );
  modal.addEventListener(
    'close',
    () => urls.forEach((u) => URL.revokeObjectURL(u)),
    { once: true },
  );
  const raw = $('#raw'),
    layout = $('#layout'),
    status = $('#status'),
    images = $('#images'),
    submit = modal.querySelector('[type=submit]');
  function preview() {
    draft = scanScores(raw.value, t, layout.value);
    $('#proposed').value = draft.draft;
    $('#report').textContent =
      draft.found +
      ' / ' +
      t.teams.length +
      ' teams matched · ' +
      draft.unread.length +
      ' unread lines · ' +
      draft.ambiguous +
      ' conflicts. ' +
      (draft.fuzzy.length
        ? 'Verify suggested names — ' + draft.fuzzy.join(', ')
        : '') +
      (layout.value === 'players'
        ? ' Set player names in Tournament setup. Enter totals and the winner after import.'
        : '');
    submit.disabled = !draft.found;
  }
  raw.oninput = layout.onchange = preview;
  preview();
  images.onchange = async () => {
    const files = Array.from(images.files);
    if (!files.length) return;
    if (
      files.length > 6 ||
      files.some(
        (f) =>
          f.size > 12 * 1024 * 1024 ||
          !['image/png', 'image/jpeg', 'image/webp'].includes(f.type),
      )
    ) {
      status.textContent =
        'Use up to six JPG, PNG or WebP images, each under 12 MB.';
      return;
    }
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = files.map((f) => URL.createObjectURL(f));
    $('#shots').innerHTML = urls
      .map(
        (url) => '<img class="shot" src="' + url + '" alt="Result screenshot">',
      )
      .join('');
    images.disabled = raw.disabled = layout.disabled = submit.disabled = true;
    status.textContent = 'Starting the local OCR engine…';
    raw.value = '';
    draft = null;
    try {
      const results = await recognizeImages(
        files,
        (i, n, stage, value) =>
          (status.textContent =
            'Image ' +
            Math.min(i + 1, n) +
            ' of ' +
            n +
            ' · ' +
            stage +
            ' ' +
            Math.round(100 * (value || 0)) +
            '%'),
      );
      if (!raw.isConnected) return;
      raw.value = results.flatMap((x) => x.lines.map((l) => l.text)).join('\n');
      const uncertain = results
        .flatMap((x) => x.lines)
        .filter((x) => x.confidence < 0.8).length;
      status.textContent =
        'Scan complete. Verify every row against the images.' +
        (uncertain ? ' Low confidence on ' + uncertain + ' lines.' : '');
    } catch {
      status.textContent =
        'Could not read this image. Try a clearer crop or paste text.';
    } finally {
      if (raw.isConnected) {
        images.disabled = raw.disabled = layout.disabled = false;
        preview();
      }
    }
  };
}
function restore(data) {
  validateWorkspace(data);
  confirmAction(
    'Restore workspace',
    'Replace all tournaments in this ' +
      (user ? 'cloud account' : 'guest workspace') +
      ' with this backup? Download your current backup first.',
    () => {
      state = data;
      entryDrafts.clear();
      page = 'Dashboard';
      studioEditMatch = exportMatch = '';
      posterPage = 0;
    },
  );
}
function showPlayers(t) {
  dialog(
    'Player names for OCR',
    '<div class="cards"><p class="muted">Use one player name per line. Each player can belong to only one team in this lobby.</p>' +
      t.teams
        .map(
          (x, i) =>
            '<label class="field">' +
            esc(x.name) +
            '<textarea rows="3" name="team' +
            i +
            '">' +
            esc((x.players || []).join('\n')) +
            '</textarea></label>',
        )
        .join('') +
      '</div>',
    'Save names',
    (fd) => {
      const all = new Set();
      const lists = t.teams.map((x, i) => orderedNames(fd.get('team' + i)));
      for (const name of lists.flat()) {
        if (all.has(normalize(name))) throw Error('Duplicate player: ' + name);
        all.add(normalize(name));
      }
      t.teams.forEach((x, i) => (x.players = lists[i]));
      commit('Names saved.');
    },
  );
}
document.addEventListener('click', async (e) => {
  const n = e.target.closest('[data-nav]');
  if (n) {
    go(n.dataset.nav);
    return;
  }
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const a = b.dataset.action,
    id = b.dataset.id,
    t = state && active();
  try {
    switch (a) {
      case 'original':
        download(new Blob([lastLocal]), 'nexsi-recovery.json');
        break;
      case 'reload':
        location.reload();
        break;
      case 'login': {
        if (unsaved()) {
          toast('Back up your changes before signing in.');
          break;
        }
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: location.origin + '/dashboard.html' },
        });
        if (error) throw error;
        break;
      }
      case 'sign-out': {
        if (unsaved()) {
          toast('Wait for sync or back up your changes and reload.');
          break;
        }
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) throw error;
        location.reload();
        break;
      }
      case 'retry':
        writer.save(state);
        break;
      case 'import-guest': {
        const local = localStorage.getItem(guestKey);
        if (!local) throw Error('No guest data on this device.');
        const data = validateWorkspace(JSON.parse(local));
        const ids = new Map(data.tournaments.map((x) => [x.id, uid()]));
        confirmAction(
          'Import guest tournaments',
          'Add copies of ' +
            data.tournaments.length +
            ' guest lobbies to this cloud account? Guest scores will stay on this device.',
          () => {
            for (const x of data.tournaments) {
              x.id = ids.get(x.id);
              if (x.groupId) x.groupId = ids.get(x.groupId);
              state.tournaments.push(x);
            }
            state.active = ids.get(data.active);
            studioEditMatch = exportMatch = '';
            posterPage = 0;
            page = 'Dashboard';
          },
        );
        break;
      }
      case 'new-lobby':
        dialog(
          'New lobby',
          field(
            'Lobby name',
            'name',
            'Lobby ' + (rooms().length + 1),
            'text',
            'required maxlength="32"',
          ) +
            '<p><label><input type="checkbox" name="copy"> Copy current roster without scores</label></p>',
          'Create lobby',
          (fd) => {
            addLobby(state, t, fd.get('name'), fd.has('copy'));
            setupNew = false;
            page = 'Tournament setup';
            entryNumber = null;
            studioEditMatch = exportMatch = '';
            posterPage = 0;
            commit('Lobby created.');
          },
        );
        break;
      case 'rooms':
        go('Lobbies');
        break;
      case 'players':
        showPlayers(t);
        break;
      case 'scan':
        scanDialog(t);
        break;
      case 'switch-to':
        switchTo(id);
        break;
      case 'backup':
        backup();
        break;
      case 'menu':
        document.querySelector('.sidebar').classList.toggle('open');
        break;
      case 'close':
        modal.close();
        break;
      case 'load-demo':
        studioEditMatch = exportMatch = '';
        posterPage = 0;
        exportMode = 'overall';
        if (!state.tournaments.some((x) => x.id === 'demo'))
          state.tournaments.push(demo());
        state.active = 'demo';
        page = 'Dashboard';
        commit('Sample workspace opened.');
        break;
      case 'new-tournament':
        go('Tournament setup', { new: true });
        break;
      case 'setup':
        go('Tournament setup');
        break;
      case 'fill-template': {
        const box = document.querySelector('#entry-text');
        if (box) {
          box.value = matchTemplate(t.teams, [], t.rules);
          box.dispatchEvent(new Event('input', { bubbles: true }));
        }
        break;
      }
      case 'clear-entry': {
        const box = document.querySelector('#entry-text');
        if (box) {
          box.value = '';
          box.dispatchEvent(new Event('input', { bubbles: true }));
        }
        break;
      }
      case 'switch':
        go('Tournaments');
        break;
      case 'reset-scores': {
        if (!t.matches.length) break;
        confirmAction(
          'Reset tournament scores',
          'Clear all ' +
            t.matches.length +
            ' saved matches for ' +
            t.name +
            '? The roster and planned match count will stay. You can restore this reset from the dashboard.',
          () => {
            resetResults(t);
            for (const key of entryDrafts.keys())
              if (key.startsWith(t.id + ':')) entryDrafts.delete(key);
          },
        );
        break;
      }
      case 'restore-scores': {
        if (!t.scoreResetBackup) break;
        confirmAction(
          'Restore reset scores',
          'Replace the current saved matches with the scores from the last reset?',
          () => {
            restoreResults(t);
            for (const key of entryDrafts.keys())
              if (key.startsWith(t.id + ':')) entryDrafts.delete(key);
          },
        );
        break;
      }
      case 'process':
        go(locked(t) ? 'Match entry' : 'Tournament setup');
        break;
      case 'edit-match': {
        const m = t.matches.find((x) => x.id === id);
        if (m) go('Match entry', { number: m.number });
        break;
      }
      case 'standings':
        go('Overall standings');
        break;
      case 'history':
        go('Match history');
        break;
      case 'studio':
        go('Point table studio');
        break;
      case 'download-poster':
        exportPoster().catch(() => toast('Could not export graphic.'));
        break;
    }
  } catch (err) {
    toast(err.message || 'Could not complete that action.');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('.sidebar')?.classList.remove('open');
});
function updateSetupPreview() {
  const box = document.querySelector('#setup-teams');
  if (!box) return;
  const count = document.querySelector('#team-count'),
    preview = document.querySelector('#roster-preview'),
    error = document.querySelector('#setup-error');
  try {
    const names = orderedNames(box.value);
    count.textContent = names.length + ' teams';
    preview.innerHTML = names.length
      ? rosterList(names.map((name) => ({ name })))
      : '';
    error.textContent = '';
  } catch (err) {
    count.textContent = 'Check shortlist';
    preview.innerHTML = '';
    error.textContent = err.message;
  }
}
function updateEntryPreview(showError = false) {
  const box = document.querySelector('#entry-text');
  if (!box) return;
  const preview = document.querySelector('#entry-preview'),
    error = document.querySelector('#entry-error');
  try {
    const rows = parseMatchPaste(box.value, active().teams, active().rules);
    preview.innerHTML =
      '<h3>Results preview</h3>' + previewRows(rows, active());
    error.textContent = '';
  } catch (err) {
    preview.innerHTML = '';
    error.textContent = showError
      ? err.message
      : 'Complete every team line to preview results.';
  }
}
function submitSetup(form, submitter) {
  const fd = new FormData(form),
    intent = submitter?.value || 'start',
    t = active();
  try {
    if (!setupNew && locked(t))
      throw Error(
        'This tournament is already started. Create a new tournament to change the roster.',
      );
    const names = orderedNames(fd.get('teams')),
      planned = Number(fd.get('planned')),
      kill = Number(fd.get('kill')),
      name = String(fd.get('name')).trim();
    if (
      !name ||
      !names.length ||
      !Number.isInteger(planned) ||
      planned < 1 ||
      planned > 1000 ||
      !Number.isFinite(kill) ||
      kill < 0
    )
      throw Error('Enter a name, valid match count, and at least one team.');
    if (names.length > 100) throw Error('Use at most 100 teams.');
    const lobbyName = fd.get('lobbyName').trim(),
      placement = fd
        .get('placement')
        .split(',')
        .map((x) => (x.trim() ? Number(x) : NaN));
    if (
      !normalize(lobbyName) ||
      (!setupNew &&
        rooms().some(
          (x) =>
            x.id !== t.id && normalize(x.lobbyName) === normalize(lobbyName),
        ))
    )
      throw Error('Use a unique lobby name.');
    if (
      !placement.length ||
      placement.length > 100 ||
      placement.some((n) => !Number.isFinite(n) || n < 0 || n > 1000000) ||
      kill > 1000000
    )
      throw Error(
        'Check placement and kill points. Enter up to 100 comma-separated values.',
      );
    const target = setupNew
      ? {
          id: uid(),
          teams: [],
          matches: [],
          lobbies: [],
          uploads: [],
          rules: defaultRules(),
        }
      : t;
    const prior = new Map(
      target.teams.map((team) => [normalize(team.name), team]),
    );
    target.teams = names.map((n) => ({
      ...prior.get(normalize(n)),
      id: prior.get(normalize(n))?.id || uid(),
      name: n,
      players: prior.get(normalize(n))?.players || [],
      logo: prior.get(normalize(n))?.logo || '',
    }));
    Object.assign(target, {
      name,
      lobbyName,
      date: fd.get('date'),
      planned,
      capacity: Math.max(12, names.length),
      category: target.category || 'Free Fire · Battle Royale',
      status: intent === 'start' ? 'Active' : 'Upcoming',
      workflowLocked: intent === 'start',
      rules: { ...target.rules, kill, placement },
    });
    if (!setupNew) for (const x of rooms()) x.name = name;
    if (setupNew) {
      state.tournaments.push(target);
      state.active = target.id;
    }
    setupNew = false;
    entryNumber = null;
    studioEditMatch = exportMatch = '';
    posterPage = 0;
    page = intent === 'start' ? 'Match entry' : 'Dashboard';
    commit(
      intent === 'start'
        ? 'Tournament started. Enter match 1.'
        : 'Draft saved.',
    );
  } catch (err) {
    document.querySelector('#setup-error').textContent = err.message;
  }
}
function submitEntry(form) {
  const t = active(),
    number = Number(form.dataset.number),
    box = form.elements.results;
  try {
    if (!locked(t)) throw Error('Start the tournament first.');
    const old = t.matches.find((m) => m.number === number);
    if (!old && number !== nextMatch(t))
      throw Error('Save the next match in sequence.');
    if (number < 1 || number > t.planned)
      throw Error('Match exceeds the planned count.');
    const rows = parseMatchPaste(box.value, t.teams, t.rules);
    saveMatchRows(t, number, rows);
    entryDrafts.delete(t.id + ':' + number);
    const next = nextMatch(t);
    entryNumber = null;
    page = next ? 'Match entry' : 'Overall standings';
    commit(
      old
        ? 'Correction saved. Standings updated.'
        : next
          ? 'Match saved. Ready for match ' + next + '.'
          : 'Tournament complete. Final standings updated.',
    );
  } catch (err) {
    document.querySelector('#entry-error').textContent = err.message;
  }
}
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.id === 'dialog-form') return;
  if (f.id === 'setup-form') {
    e.preventDefault();
    submitSetup(f, e.submitter);
    return;
  }
  if (f.id === 'entry-form') {
    e.preventDefault();
    submitEntry(f);
    return;
  }
  if (f.id === 'studio-score-form') {
    e.preventDefault();
    const t = active(),
      match = t.matches.find((m) => m.id === f.dataset.id),
      error = document.querySelector('#studio-score-error');
    try {
      if (!match) throw Error('Select a saved match.');
      const teams = t.teams.filter((team) =>
          match.rows.some((r) => r.teamId === team.id),
        ),
        fd = new FormData(f);
      const text = teams
        .map((team, i) =>
          [
            fd.get('points' + i),
            fd.get('kills' + i),
            fd.has('win' + i) ? 1 : 0,
          ].join(', '),
        )
        .join('\n');
      const rows = parseMatchPaste(text, teams, t.rules);
      saveMatchRows(t, match.number, rows);
      entryDrafts.delete(t.id + ':' + match.number);
      studioEditMatch = match.id;
      if (exportMode === 'match') exportMatch = match.id;
      commit('Scores saved. Studio and standings updated.');
    } catch (err) {
      error.textContent = err.message;
    }
    return;
  }
  if (f.id === 'settings-form') {
    e.preventDefault();
    const fd = new FormData(f);
    try {
      const handle = fd.get('handle').trim();
      if (!handle) throw Error('Enter a handle.');
      state.social = {
        discord: socialUrl(fd.get('discord')),
        instagram: socialUrl(fd.get('instagram')),
        handle,
      };
      commit('Settings saved.');
    } catch (err) {
      toast(err.message);
    }
  }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'setup-teams') {
    updateSetupPreview();
    return;
  }
  if (el.id === 'entry-text') {
    const n = Number(document.querySelector('#entry-form').dataset.number);
    entryDrafts.set(active().id + ':' + n, el.value);
    updateEntryPreview();
    return;
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'entry-number') {
    go('Match entry', { number: Number(el.value) });
    return;
  }
  if (el.id === 'studio-score-match') {
    studioEditMatch = el.value;
    render();
    return;
  }
  if (el.id === 'lobby') {
    switchTo(el.value);
    return;
  }
  if (el.id === 'restore' && el.files[0]) {
    try {
      const f = el.files[0];
      if (f.size > 16 * 1024 * 1024) throw Error();
      restore(JSON.parse(await f.text()));
    } catch {
      toast('Check the backup format and file size (16 MB max).');
    }
    el.value = '';
    return;
  }
  if (el.closest('.grid') && $('#poster')) {
    exportMode = $('#mode').value;
    exportMatch = $('#export-match').value;
    dimensions = $('#dimensions').value;
    theme = $('#theme').value;
    format = $('#format').value;
    const size = (id) =>
      Math.min(5000, Math.max(600, Math.round(Number($(id).value) || 1080)));
    customW = size('#cw');
    customH = size('#ch');
    posterPage =
      el.id === 'poster-page' ? +el.value : el.id === 'format' ? posterPage : 0;
    initPoster();
  }
});
const emblem = new Image();
emblem.src = '/nexsi-logo.png';
function initPoster() {
  for (const [key, v] of Object.entries({
    mode: exportMode,
    'export-match': exportMatch,
    dimensions,
    theme,
    format,
    cw: customW,
    ch: customH,
  }))
    $('#' + key).value = v;
  $('#cw').parentElement.parentElement.hidden = dimensions !== 'custom';
  $('#export-match').parentElement.hidden = exportMode !== 'match';
  drawPoster();
  Promise.all([
    emblem.decode().catch(() => {}),
    document.fonts.load('700 32px "Barlow Condensed"'),
    document.fonts.load('700 20px "Manrope Variable"'),
  ]).then(() => {
    if ($('#poster')) drawPoster();
  });
}
function drawPoster() {
  const t = active(),
    match = t.matches.find((x) => x.id === exportMatch) || t.matches.at(-1);
  const matches = exportMode === 'match' && match ? [match] : t.matches;
  const rows = matches.length
    ? standings(
        exportMode === 'match'
          ? t.teams.filter((x) => match.rows.some((r) => r.teamId === x.id))
          : t.teams,
        matches,
        t.rules,
      )
    : [];
  const [w, h] =
    dimensions === 'custom'
      ? [customW, customH]
      : dimensions.split('x').map(Number);
  const title =
    exportMode === 'match'
      ? 'Match ' + (match?.number || 1)
      : exportMode === 'final'
        ? 'Final standings'
        : 'Overall standings';
  const pages = paint($('#poster'), {
    emblem,
    w,
    h,
    title,
    theme,
    rows,
    t,
    handle: state.social.handle,
    page: posterPage,
  });
  $('#poster-page').innerHTML = Array.from(
    { length: pages || 1 },
    (_, i) =>
      '<option value="' +
      i +
      '">Page ' +
      (i + 1) +
      ' of ' +
      pages +
      '</option>',
  ).join('');
  $('#poster-page').value = posterPage;
  $('#poster-page').parentElement.hidden = pages < 2;
  $('[data-action="download-poster"]').disabled = !pages;
  return pages;
}
async function exportPoster() {
  await document.fonts.ready;
  if (!$('#poster') || !drawPoster()) return;
  const c = $('#poster'),
    f = format,
    name =
      'NEXSI-' +
      active()
        .name.replace(/[^a-z0-9]+/gi, '-')
        .slice(0, 45) +
      '-' +
      active().lobbyName.replace(/[^a-z0-9]+/gi, '-') +
      '-' +
      exportMode +
      (exportMode === 'match'
        ? '-' +
          (
            active().matches.find((m) => m.id === exportMatch) ||
            active().matches.at(-1)
          ).number
        : '') +
      '-' +
      (posterPage + 1);
  const width = c.width,
    height = c.height;
  const blob = await new Promise((r) =>
    c.toBlob(r, f === 'PNG' ? 'image/png' : 'image/jpeg', 0.96),
  );
  if (!blob) throw Error('Export failed.');
  download(
    f === 'PDF'
      ? pdfFromJpeg(new Uint8Array(await blob.arrayBuffer()), width, height)
      : blob,
    name + '.' + f.toLowerCase(),
  );
}
start();
