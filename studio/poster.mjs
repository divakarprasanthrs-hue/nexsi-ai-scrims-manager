// All coordinates are in a 1080-unit-wide design space. Split long rosters into
// numbered pages so landscape and mobile exports never silently drop teams.
export function paint(
  canvas,
  { emblem, w, h, theme, title, t, rows, handle, page },
) {
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d'),
    H = (1080 * h) / w;
  c.scale(w / 1080, w / 1080);
  const gold = '#f7cd80',
    accent =
      theme === 'Ice blue' ? '#89dfff' : theme === 'Crimson' ? '#ff8078' : gold;
  const white = '#f6f6f5',
    dim = '#a5a9b3',
    bg = '#0d0e12';
  function rect(x, y, width, height, color) {
    c.fillStyle = color;
    c.fillRect(x, y, width, height);
  }
  function text(
    value,
    x,
    y,
    size,
    color = white,
    align = 'left',
    max = 1060,
    display = false,
  ) {
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font =
      '700 ' +
      size +
      'px "' +
      (display ? 'Barlow Condensed' : 'Manrope Variable') +
      '", Arial, sans-serif';
    c.fillText(String(value), x, y, max);
  }
  rect(0, 0, 1080, H, bg);
  if (!rows.length || H < 440 || H > 2600) {
    text(
      !rows.length
        ? 'Save a match to preview standings'
        : 'Choose a less extreme aspect ratio',
      540,
      H / 2,
      32,
      dim,
      'center',
    );
    return 0;
  }
  const wide = H < 810;
  const head = wide ? 104 : Math.min(280, H * 0.188),
    foot = wide ? 46 : Math.min(128, H * 0.09),
    band = wide ? 35 : 52;
  const available = H - head - foot - band;
  const perPage = Math.min(24, Math.floor(available / (wide ? 29 : 44))),
    pages = Math.ceil(rows.length / perPage);
  const start = Math.min(page, pages - 1) * perPage,
    subset = rows.slice(start, start + perPage);
  const step = Math.min(available / subset.length, wide ? 57 : 106);
  const top = head + Math.max(0, (available - step * subset.length) * 0.35);
  const g = c.createLinearGradient(1080, 0, 190, head);
  g.addColorStop(0, accent + '28');
  g.addColorStop(1, bg);
  rect(0, 0, 1080, head, g);
  rect(43, 0, 125, 6, accent);
  const logo = wide ? 91 : head * 0.83;
  if (emblem?.naturalWidth) {
    c.save();
    c.globalCompositeOperation = 'screen';
    c.filter = 'contrast(112%)';
    c.drawImage(
      emblem,
      132,
      55,
      455,
      455,
      1044 - logo,
      (head - logo) / 2,
      logo,
      logo,
    );
    c.restore();
  }
  text(
    'N E X S I    /    E S P O R T S',
    45,
    head * 0.2,
    wide ? 14 : 19,
    accent,
  );
  text(
    title.toUpperCase(),
    42,
    head * 0.51,
    wide ? 46 : Math.min(90, head * 0.44),
    white,
    'left',
    775,
    true,
  );
  text(
    t.name + '   /   ' + t.lobbyName,
    45,
    head * 0.84,
    wide ? 16 : 24,
    dim,
    'left',
    790,
  );
  const col = [92, 158, 613, 752, 868, 994];
  rect(43, top, 994, band, accent);
  ['RANK', 'TEAM', 'BOOYAH', 'POS', 'ELIM', 'TOTAL'].forEach((v, i) =>
    text(
      v,
      col[i],
      top + band / 2,
      wide ? 15 : 18,
      bg,
      i === 1 ? 'left' : 'center',
    ),
  );
  subset.forEach((r, i) => {
    const rank = i + start,
      y = top + band + i * step;
    const metal = [gold, '#d4dfed', '#eba47a'][rank];
    const ink = rank === 0 ? accent : white;
    rect(
      43,
      y,
      994,
      step - 1,
      rank === 0 ? accent + '24' : i % 2 ? '#17191e' : '#1d2027',
    );
    if (metal) rect(43, y, 5, step - 1, metal);
    const center = y + step * 0.5,
      size = Math.min(step * 0.48, 29);
    text(
      String(rank + 1).padStart(2, '0'),
      col[0],
      center,
      size * 1.24,
      metal || dim,
      'center',
      72,
      true,
    );
    text(r.name, col[1], center, size, ink, 'left', 380);
    [r.wins, r.pp, r.kp, r.tp].forEach((v, k) =>
      text(
        v,
        col[k + 2],
        center,
        k === 3 ? size * 1.25 : size,
        v === 0 ? '#747986' : k === 3 ? ink : white,
        'center',
        96,
        k === 3,
      ),
    );
  });
  const bottom = H - foot * 0.48;
  text(handle, 44, bottom, wide ? 15 : 20, accent, 'left', 385);
  text(
    [
      t.date,
      pages > 1 ? 'PAGE ' + (page + 1) + ' / ' + pages : '',
      t.matches.length + ' / ' + t.planned + ' MATCHES',
    ]
      .filter(Boolean)
      .join('    •    '),
    1036,
    bottom,
    wide ? 14 : 19,
    dim,
    'right',
    610,
  );
  return pages;
}
