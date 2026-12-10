// dashboard.js — מסך הדאשבורד: היום במבט אחד, תובנות, 14 ימים אחרונים, יומן עריכות.
// משתמש בנתונים מ-history.js ובחישובים מ-app.js. רק מצייר, לא משנה כלום.

const shortDate = d => `${d.getDate()}.${d.getMonth() + 1}`;

function renderDashboard() {
  const body = $('dash-body');
  body.innerHTML = '';
  body.append(glanceSection(), insightsSection(), historySection(), editLogSection());
}

// כותרת של חלק + קופסה
function dashSection(title, icon) {
  const sec = document.createElement('section');
  sec.className = 'dash-section';
  sec.innerHTML = `<h3 class="section-head"><span class="sh-title">${doodle(icon, 'sh-doodle')}${title}</span></h3>`;
  return sec;
}

// ---------- 1. היום במבט אחד ----------
function glanceSection() {
  const sec = dashSection('היום במבט אחד', 'sparkle');
  const day = `ליום ${DAY_NAMES[tomorrow]}`;
  const order = CHEESE_ORDER_DAYS.includes(today);
  let tiles;
  if (noCountToday) {
    tiles = [
      { big: '—', label: 'היום שבת, לא סופרים' },
      { big: order ? '📦' : '—', label: order ? 'היום הזמנת גבינות' : 'אין הזמנה היום' },
    ];
  } else {
    const { total, done } = progressCounts();
    const preps = buildList().preps.length;
    const notesN = dayNotes().length;
    tiles = [
      { big: preps, label: `הכנות ${day}` },
      { big: `${done}/${total}`, label: 'שורות בוצעו', bar: total ? done / total : 0 },
      { big: order ? '📦' : '—', label: order ? 'היום הזמנת גבינות וביצים' : 'אין הזמנה היום' },
      { big: notesN, label: notesN === 1 ? `הערה ${day}` : `הערות ${day}` },
    ];
  }
  const grid = document.createElement('div');
  grid.className = 'tiles';
  tiles.forEach(t => {
    const tile = document.createElement('div');
    tile.className = 'card tile';
    tile.innerHTML = `<p class="tile-big">${esc(t.big)}</p><p class="tile-label">${esc(t.label)}</p>` +
      (t.bar !== undefined ? `<div class="mini-track" aria-hidden="true"><div class="mini-bar" style="width:${Math.round(t.bar * 100)}%"></div></div>` : '');
    grid.appendChild(tile);
  });
  sec.appendChild(grid);
  return sec;
}

// ---------- 2. תובנות ----------
function insightsSection() {
  const sec = dashSection('תובנות', 'rays');
  const list = insights(loadHistory());
  if (!list.length) {
    sec.insertAdjacentHTML('beforeend', `<div class="card dash-empty">
      <p>עוד אין תובנות. אחרי 3 ספירות נדע אם משהו נגמר כל הזמן או נשאר יותר מדי.</p></div>`);
    return sec;
  }
  list.forEach(it => {
    const up = it.type === 'runs-out';
    sec.insertAdjacentHTML('beforeend', `<div class="card insight ${up ? 'insight-up' : 'insight-down'}">
      <span class="insight-badge">${up ? '📈 להעלות?' : '📉 להוריד?'}</span>
      <p class="insight-text">${esc(it.text)}</p></div>`);
  });
  return sec;
}

// ---------- 3. 14 הימים האחרונים ----------
function historySection() {
  const sec = dashSection('14 הימים האחרונים', 'croissant');
  const days = lastDays(loadHistory(), now, 14);
  days.forEach(({ date, entry }) => {
    const label = `${DAY_NAMES[date.getDay()]} ${shortDate(date)}`;
    if (!entry) {
      sec.insertAdjacentHTML('beforeend', `<div class="hist-day hist-empty">
        <span class="hist-label">${label}</span><span class="hist-meta">${date.getDay() === 6 ? 'שבת' : 'לא נספר'}</span></div>`);
      return;
    }
    const pct = entry.total ? Math.round(entry.done / entry.total * 100) : 0;
    const toDay = DAY_NAMES[parseIso(entry.listDate).getDay()];
    const det = document.createElement('details');
    det.className = 'card hist-day';
    det.innerHTML = `
      <summary>
        <span class="hist-label">${label} <small>⬅ ${toDay}</small></span>
        <span class="hist-meta">${entry.done}/${entry.total} בוצעו · ${entry.needs.length} להכין${entry.notes ? ` · 📝 ${entry.notes}` : ''}</span>
        <span class="mini-track" aria-hidden="true"><span class="mini-bar" style="width:${pct}%"></span></span>
      </summary>
      ${detailTable(entry)}`;
    sec.appendChild(det);
  });
  return sec;
}

// טבלה של יום אחד: הכנה | נשאר | יעד | להכין
function detailTable(entry) {
  const names = Object.keys(entry.targets);
  if (!names.length) { // שישי: טקסט חופשי, בלי יעדים
    return `<ul class="hist-list">${entry.needs.map(n => `<li>${esc(n.name)}</li>`).join('') || '<li>לא נכתבו הכנות</li>'}</ul>`;
  }
  const rows = names.map(name => {
    const left = entry.counted[name] || 0;
    const target = entry.targets[name];
    const need = target - left;
    return `<tr><th scope="row">${esc(name)}</th><td>${fmt(left)}</td><td>${fmt(target)}</td>
      <td>${need > 0 ? `<b>${fmt(need)}</b>` : '✓ מספיק'}</td></tr>`;
  }).join('');
  return `<table class="hist-table">
    <thead><tr><th scope="col">הכנה</th><th scope="col">נשאר</th><th scope="col">יעד</th><th scope="col">להכין</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

// ---------- 4. יומן עריכות ----------
function editLogSection() {
  const sec = dashSection('יומן עריכות', 'moka');
  const log = loadEditLog().slice().reverse(); // החדש למעלה
  if (!log.length) {
    sec.insertAdjacentHTML('beforeend', `<div class="card dash-empty">
      <p>עוד אין שינויים. כשמשנים יעד או מוסיפים הכנה במסך ההגדרות, כל שינוי יירשם כאן, עם אפשרות להחזיר.</p></div>`);
    return sec;
  }
  const list = document.createElement('div');
  list.className = 'card edit-log';
  log.forEach(e => {
    const t = new Date(e.at);
    list.insertAdjacentHTML('beforeend', `<div class="edit-row">
      <span class="edit-when">${DAY_NAMES[t.getDay()]} ${shortDate(t)}, ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}</span>
      <span class="edit-what"><b>${esc(e.prep)}</b>: ${esc(e.what)} ${esc(e.from ?? '—')} ⬅ ${esc(e.to ?? '—')}</span></div>`);
  });
  sec.appendChild(list);
  return sec;
}
