// app.js — הסו-שף: קורא את דף הפאר (data.js) ואת הספירה, ומוציא רשימה למחר.
// חלק 2 הוסיף: שם וברכה, לשוניות עם מעברים מונפשים, רטט, פס התקדמות וחגיגה.

const DEFAULT_STEP = 0.5; // לחיצה על + / − = חצי ליטר, אלא אם בהכנה כתוב step אחר

// ---------- 1. איזה יום היום, ולאיזה יום סופרים ----------
// לבדיקה: ?day=5 מעמיד פנים שהיום שישי (0 = ראשון ... 6 = שבת)
const forcedDay = new URLSearchParams(location.search).get('day');
// משמרת שנגמרת אחרי חצות: עד 04:00 בלילה זה עדיין "אתמול"
const DAY_START_HOUR = 4;
const workDay = d => d.getHours() < DAY_START_HOUR
  ? new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, d.getHours(), d.getMinutes())
  : d;
const realNow = workDay(new Date());
const now = forcedDay === null ? realNow : new Date(
  realNow.getFullYear(), realNow.getMonth(),
  realNow.getDate() + ((Number(forcedDay) - realNow.getDay() + 7) % 7), // היום הקרוב עם היום המבוקש
  realNow.getHours(), realNow.getMinutes());
const today = now.getDay();

// יום הרשימה: בדרך כלל מחר. בשישי סופרים לראשון (בשבת סגור). בשבת עצמה לא סופרים.
const noCountToday = today === 6;                     // היום שבת: לא סופרים
const daysAhead = today === 5 ? 2 : 1;                // שישי → ראשון, כל השאר → מחר
const listDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, 12);
const tomorrow = listDate.getDay();                   // השם נשאר "tomorrow": היום שאליו סופרים
const fridayTomorrow = tomorrow === 5;                // סופרים לשישי: טקסט חופשי
const targetKey = tomorrow === 4 ? 'thursday' : 'regular'; // סופרים לחמישי: יעדי חמישי

// ---------- 2. שמירה בטלפון (כל יום מתחיל נקי) ----------
const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const dateKey = dayKey(now);
function load(name) {
  // אם מה שנשמר בטלפון נפגם, מתחילים נקי במקום לקרוס
  try {
    const saved = localStorage.getItem(`${name}-${dateKey}`);
    const data = saved ? JSON.parse(saved) : {};
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}
function save(name, value) {
  localStorage.setItem(`${name}-${dateKey}`, JSON.stringify(value));
}
const counts = load('counts'); // כמה נשאר מכל הכנה. { 'טונה': 1.5, ... }
const checks = load('checks'); // אילו שורות סומנו בוי
let notes = loadNotes();                                  // כל ההערות (notes.js)
const dayNotes = () => noCountToday ? [] : notesForDate(notes, listDate); // ההערות של יום הרשימה
const fridayText = () => localStorage.getItem(`friday-${dateKey}`) || ''; // הטקסט החופשי לשישי

// ---------- 3. עזרים קטנים ----------
const fmt = n => String(Math.round(n * 10) / 10); // 7.50000001 → 7.5
const $ = id => document.getElementById(id);
// טקסט שנכנס ל-HTML: הופך < > & " לתווים בטוחים, כדי ש"<2 ל׳" או "a & b" לא ישברו את הדף
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// ציור מהפוסטר (doodles.svg), למשל doodle('vespa')
const doodle = (id, cls = '') => `<svg class="doodle ${cls}" aria-hidden="true"><use href="doodles.svg#${id}"/></svg>`;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = (ms = 10) => { if (navigator.vibrate) navigator.vibrate(ms); }; // רטט קצר (באנדרואיד)

// היעד של הכנה למחר: מספר, NO_QTY, טקסט קבוע, או undefined (לא מופיעה מחר)
function targetFor(prep) {
  if (prep.days && !prep.days.includes(tomorrow)) return undefined;
  return prep[targetKey];
}

// ---------- 4. שם וברכה ----------
function greetingWord() {
  const h = new Date().getHours();
  if (h < DAY_START_HOUR) return 'ערב טוב'; // אחרי חצות, עוד באותה משמרת
  if (h < 12) return 'בוקר טוב';
  if (h < 18) return 'צהריים טובים';
  return 'ערב טוב';
}
function greetingEmoji() {
  const h = new Date().getHours();
  return h < DAY_START_HOUR ? '🌙' : h < 12 ? '☕' : h < 18 ? '🥪' : '🌙';
}
function renderHeader() {
  const name = localStorage.getItem('name') || '';
  $('greeting').textContent = `${greetingWord()}${name ? ' ' + name : ''} ${greetingEmoji()}`;
  $('today-date').textContent = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' }).format(now);
  $('subline').textContent = noCountToday
    ? 'היום שבת, לא סופרים'
    : fridayTomorrow
      ? 'מחר שישי: כותבים מה להכין'
      : `סופרים לקראת יום ${DAY_NAMES[tomorrow]}`;
  $('order-banner').hidden = !CHEESE_ORDER_DAYS.includes(today); // רק בימי הזמנה (היום, לא מחר)
  $('settings-name').value = name;
}

function saveName(name) {
  localStorage.setItem('name', name.trim());
  renderHeader();
}

function setupWelcome() {
  if (localStorage.getItem('name')) return;
  const box = $('welcome');
  box.hidden = false;
  setTimeout(() => $('welcome-name').focus(), 300);
  $('welcome-form').onsubmit = async e => {
    e.preventDefault();
    const name = $('welcome-name').value.trim();
    if (!name) return;
    saveName(name);
    buzz(20);
    if (!reduceMotion()) {
      await box.animate(
        [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }],
        { duration: 350, easing: 'ease-in' }
      ).finished;
    }
    box.hidden = true;
  };
}

// ---------- 5. מסך ספירה ----------
function renderCount() {
  const box = $('count-list');
  box.innerHTML = '';

  if (noCountToday) {
    box.innerHTML = `
      <div class="card empty">
        ${doodle('vespa', 'empty-doodle')}
        <p class="empty-title">היום שבת, לא סופרים</p>
        <p class="empty-text">אין מה לספור היום. שבת שלום!</p>
      </div>`;
    $('to-list-btn').hidden = true;
    return;
  }

  if (fridayTomorrow) { renderFridayInput(box); return; }

  PREPS.forEach(prep => {
    const target = targetFor(prep);
    if (typeof target !== 'number') return; // סופרים רק הכנות עם יעד
    const step = prep.step || DEFAULT_STEP;

    const card = document.createElement('article');
    card.className = 'card count-card';
    card.innerHTML = `
      <div class="cc-info">
        <h3 class="cc-name">${esc(prep.name)}</h3>
        <p class="cc-meta">
          <span>יעד ${target} ${esc(prep.unit)}</span>
          <span class="pill need-pill"></span>
          ${prep.pass ? '<span class="pill pill-pass">+ פס</span>' : ''}
        </p>
      </div>
      <div class="stepper">
        <button class="step-btn plus" type="button" aria-label="הוסף ${fmt(step)} ${esc(prep.unit)}, ${esc(prep.name)}">
          <svg class="icon" aria-hidden="true"><use href="#i-plus"/></svg>
        </button>
        <output class="value" aria-live="polite"></output>
        <button class="step-btn minus" type="button" aria-label="הורד ${fmt(step)} ${esc(prep.unit)}, ${esc(prep.name)}">
          <svg class="icon" aria-hidden="true"><use href="#i-minus"/></svg>
        </button>
      </div>`;

    const valueEl = card.querySelector('.value');
    const needEl = card.querySelector('.need-pill');
    const minusBtn = card.querySelector('.minus');

    // מעדכן את המספר ואת "להכין X" / "יש מספיק" בכרטיס
    function paint() {
      const left = counts[prep.name] || 0;
      const need = target - left;
      valueEl.innerHTML = `${fmt(left)}<small> ${esc(prep.unit)}</small>`; // "0 ל׳": היחידה ליד המספר
      valueEl.setAttribute('aria-label', `נשאר ${fmt(left)} ${prep.unit}`);
      needEl.className = 'pill ' + (need > 0 ? 'pill-need' : 'pill-ok');
      needEl.textContent = need > 0 ? `להכין ${fmt(need)}` : '✓ יש מספיק';
      minusBtn.disabled = left <= 0;
    }

    function change(dir) {
      const next = Math.max(0, (counts[prep.name] || 0) + step * dir);
      counts[prep.name] = next;
      save('counts', counts);
      recordToday();
      paint();
      buzz();
      if (!reduceMotion()) {
        valueEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
          { duration: 220, easing: 'ease-out' });
      }
    }

    card.querySelector('.plus').onclick = () => change(1);
    minusBtn.onclick = () => change(-1);
    paint();
    box.appendChild(card);
  });
}

// ---------- 5ב. שישי: טקסט חופשי ----------
// כל שורה שכותבים = שורה ברשימה עם וי
function renderFridayInput(box) {
  $('t-count').textContent = 'הכנות לשישי';
  document.querySelector('#screen-count .hint').textContent = 'כל שורה = משימה ברשימה. נשמר לבד.';
  box.innerHTML = `
    <div class="card setting">
      <label for="friday-text" class="setting-title">מה צריך להכין לשישי?</label>
      <textarea id="friday-text" class="text-input friday-text" rows="7"
        placeholder="חצי סיר סלסה&#10;2 ל׳ איולי כוסברה&#10;לחתוך אגס"></textarea>
    </div>`;
  const ta = $('friday-text');
  ta.value = fridayText();
  ta.oninput = () => { localStorage.setItem(`friday-${dateKey}`, ta.value); recordToday(); };
  $('to-list-btn').firstChild.textContent = 'סיימתי, לרשימה ';
}

const fridayLines = () => fridayText().split('\n').map(l => l.trim()).filter(Boolean);

// ---------- 6. החישוב: מה להכין מחר ----------
// כל שורה: { name, qty, pass }. qty ריק = רק שם
function buildList() {
  if (fridayTomorrow) { // שישי: הטקסט החופשי + הכנות של שישי (רומנה) + לאפות
    const asName = name => ({ name, qty: '', pass: false });
    const fridayPreps = PREPS.filter(p => p.days && p.days.includes(5)).map(p => asName(p.name));
    return { preps: [...fridayLines().map(asName), ...fridayPreps], fixed: FRIDAY_TASKS.map(asName), cleaning: [] };
  }
  const preps = [];
  PREPS.forEach(prep => {
    const target = targetFor(prep);
    if (target === undefined) return;               // לא מופיעה מחר
    const pass = !!prep.pass;
    if (target === NO_QTY) {                          // רק שם
      preps.push({ name: prep.name, qty: '', pass });
      return;
    }
    if (typeof target === 'string') {                 // כמות קבועה, למשל '2 סירים'
      preps.push({ name: prep.name, qty: target, pass });
      return;
    }
    const need = target - (counts[prep.name] || 0);  // יעד פחות מה שנשאר (לא מולא = 0)
    if (need <= 0) return;                            // יש מספיק
    preps.push({ name: prep.name, qty: `${fmt(need)} ${prep.unit}`, pass });
  });
  const asItem = name => ({ name, qty: '', pass: false });
  const cleaning = [...(CLEANING[tomorrow] || []), CLEANING_ALWAYS].map(asItem);
  return { preps, fixed: FIXED_TASKS.map(asItem), cleaning };
}

// שורה כטקסט פשוט: "איולי לימון: 1 ל׳ + פס"
const itemText = it => `${it.name}${it.qty ? ': ' + it.qty : ''}${it.pass ? ' + פס' : ''}`;

// מפתח לסימון וי. שורה ראשונה = הטקסט שלה; שורה זהה נוספת = "טקסט#2", "#3"...
// ככה שתי שורות "לאפות לחם" לא מסומנות יחד
function withKeys(list) {
  const seen = {};
  const tag = items => items.map(it => {
    const t = itemText(it);
    seen[t] = (seen[t] || 0) + 1;
    return { ...it, key: seen[t] === 1 ? t : `${t}#${seen[t]}` };
  });
  return { preps: tag(list.preps), fixed: tag(list.fixed), cleaning: tag(list.cleaning) };
}

// ---------- 6ב. רישום היום ליומן (history.js) ----------
// נקרא אחרי כל ספירה / וי / טקסט לשישי. במצב בדיקה (?day=) לא רושמים, כדי לא ללכלך את ההיסטוריה
function recordToday() {
  if (noCountToday || forcedDay !== null) return;
  const targets = {};
  PREPS.forEach(p => { const t = targetFor(p); if (typeof t === 'number') targets[p.name] = t; });
  const { total, done } = progressCounts();
  recordDay({
    workDate: isoDate(now),
    listDate: isoDate(listDate),
    counted: { ...counts },
    targets: fridayTomorrow ? {} : targets,
    needs: buildList().preps.filter(it => it.qty).map(it => ({ name: it.name, qty: it.qty })),
    total, done,
    notes: dayNotes().length,
  });
}

// ---------- 7. מסך רשימה ----------
let celebrated = false;

function renderList() {
  const list = withKeys(buildList());
  $('list-title').textContent = noCountToday ? 'שבת' : `רשימה ליום ${DAY_NAMES[tomorrow]}`;
  const box = $('prep-list');
  box.innerHTML = '';
  $('day-notes').innerHTML = ''; // מנקים הערות ישנות לפני כל בנייה
  if (noCountToday) {
    box.innerHTML = `<div class="card empty">${doodle('vespa', 'empty-doodle')}
      <p class="empty-title">היום שבת, אין רשימה</p><p class="empty-text">שבת שלום! הרשימה לראשון נבנית ביום שישי.</p></div>`;
    $('share-btn').hidden = true;
    document.querySelector('.progress').hidden = true;
    return;
  }
  $('share-btn').hidden = false;
  document.querySelector('.progress').hidden = false;
  if (fridayTomorrow && !fridayLines().length) {
    box.innerHTML = `<div class="card empty">${doodle('croissant', 'empty-doodle')}
      <p class="empty-title">עוד לא כתבת הכנות לשישי</p><p class="empty-text">בלשונית "ספירה" כותבים שורה לכל הכנה.</p></div>`;
    renderDayNotes(); // הערות לשישי עדיין רלוונטיות
    $('share-btn').hidden = true;
    document.querySelector('.progress').hidden = true;
    return;
  }
  renderDayNotes();
  addSection(box, 'הכנות', list.preps, 'croissant');
  if (list.fixed.length) addSection(box, 'קבוע', list.fixed, 'bun');
  if (list.cleaning.length) addSection(box, 'ניקיון', list.cleaning, 'sparkle');
  celebrated = allDone();
  updateProgress();
}

function addSection(box, title, items, icon) {
  const head = document.createElement('h3');
  head.className = 'section-head';
  const done = items.filter(it => checks[it.key]).length;
  head.innerHTML = `<span class="sh-title">${doodle(icon, 'sh-doodle')}${title}</span><span class="section-count">${done} / ${items.length}</span>`;
  box.appendChild(head);

  items.forEach(it => {
    const key = it.key;
    const row = document.createElement('label'); // label: לחיצה על כל השורה מסמנת וי
    row.className = 'card check-row';
    row.innerHTML = `
      <input type="checkbox">
      <span class="checkmark" aria-hidden="true"><svg class="icon"><use href="#i-check"/></svg></span>
      <span class="cr-text"><b>${esc(it.name)}</b>${it.qty ? ` <span class="qty">${esc(it.qty)}</span>` : ''}${it.pass ? ' <span class="pill pill-pass">+ פס</span>' : ''}</span>`;
    const cb = row.querySelector('input');
    cb.checked = !!checks[key];
    row.classList.toggle('done', cb.checked);
    cb.onchange = () => {
      checks[key] = cb.checked;
      save('checks', checks);
      recordToday();
      row.classList.toggle('done', cb.checked);
      buzz(cb.checked ? 15 : 8);
      if (cb.checked && !reduceMotion()) {
        row.querySelector('.checkmark').animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }],
          { duration: 280, easing: 'ease-out' });
      }
      const d = items.filter(x => checks[x.key]).length;
      head.querySelector('.section-count').textContent = `${d} / ${items.length}`;
      updateProgress();
    };
    box.appendChild(row);
  });
}

function allRows() {
  const l = withKeys(buildList());
  return [...l.preps, ...l.fixed, ...l.cleaning].map(it => it.key);
}
// כמה שורות יש וכמה סומנו (כולל הערות)
function progressCounts() {
  const rows = allRows();
  const dn = dayNotes();
  return {
    total: rows.length + dn.length,
    done: rows.filter(k => checks[k]).length + dn.filter(n => isNoteDone(n, listDate)).length,
  };
}
function allDone() {
  const { total, done } = progressCounts();
  return total > 0 && done === total;
}

function updateProgress() {
  const { total, done } = progressCounts();
  const pct = total ? Math.round(done / total * 100) : 0;
  $('progress-text').textContent = done === total && total
    ? 'הכול מוכן! 🎉'
    : `${done} מתוך ${total} בוצעו`;
  $('progress-bar').style.width = pct + '%';
  const wrap = $('progress-bar-wrap');
  wrap.setAttribute('aria-valuemax', total);
  wrap.setAttribute('aria-valuenow', done);
  wrap.setAttribute('aria-label', `${done} מתוך ${total} בוצעו`);

  const finished = allDone();
  if (finished && !celebrated) celebrate();
  celebrated = finished;
}

// ---------- 8. חגיגה ----------
// action (לא חובה): { label: 'בטל', fn: () => ... } — כפתור בתוך ההודעה
function toast(text, ms = 2800, action) {
  const t = $('toast');
  t.textContent = '';
  const span = document.createElement('span');
  span.textContent = text;
  t.appendChild(span);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-action';
    b.textContent = action.label;
    b.onclick = () => { action.fn(); t.hidden = true; clearTimeout(toast.timer); };
    t.appendChild(b);
  }
  t.hidden = false;
  if (!reduceMotion()) t.animate([{ opacity: 0, transform: 'translate(-50%, 12px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 250, easing: 'ease-out' });
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}

function celebrate() {
  const name = localStorage.getItem('name') || '';
  toast(`כל הכבוד${name ? ' ' + name : ''}! הכול מוכן ליום ${DAY_NAMES[tomorrow]} 🎉`);
  buzz([20, 60, 20]);
  if (reduceMotion()) return;
  const colors = ['#E5392B', '#F7C531', '#2F8F3A', '#4A8FE7', '#2E2A6E'];
  const box = $('confetti');

  // הווספה מהפוסטר נוסעת לרוחב המסך (מימין לשמאל, כמו שקוראים)
  const ride = document.createElement('div');
  ride.className = 'ride';
  ride.innerHTML = doodle('vespa');
  box.appendChild(ride);
  ride.animate(
    [{ transform: 'translateX(0) rotate(0)' }, { transform: 'translateX(-55vw) rotate(-3deg)' }, { transform: 'translateX(-130vw) rotate(0)' }],
    { duration: 2400, easing: 'cubic-bezier(.45,0,.55,1)' }
  ).finished.then(() => ride.remove());

  for (let i = 0; i < 60; i++) {
    const p = document.createElement('span');
    p.style.left = Math.random() * 100 + 'vw';
    if (i % 4 === 0) { // כל רביעי: לב או נצנוץ במקום פתית
      p.className = 'shape';
      p.style.color = colors[i % colors.length];
      p.innerHTML = doodle(i % 8 === 0 ? 'heart' : 'sparkle');
    } else {
      p.style.background = colors[i % colors.length];
    }
    box.appendChild(p);
    const drift = (Math.random() - 0.5) * 160;
    p.animate(
      [{ transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
       { transform: `translate(${drift}px, 105vh) rotate(${Math.random() * 720}deg)`, opacity: 0.9 }],
      { duration: 1600 + Math.random() * 1200, delay: Math.random() * 300, easing: 'cubic-bezier(.2,.6,.4,1)' }
    ).finished.then(() => p.remove());
  }
}

// ---------- 9. שיתוף בוואטסאפ (אותו טקסט כמו בשלב 1) ----------
function shareText() {
  const l = buildList();
  const noteLines = dayNotes().map(n => '📝 ' + n.text); // הערות היום, ראשונות
  if (fridayTomorrow) {
    return [
      `*הכנות ליום ${DAY_NAMES[tomorrow]}:*`, ...noteLines, ...l.preps.map(it => '• ' + itemText(it)),
      '', '*קבוע:*', ...l.fixed.map(it => '• ' + itemText(it)),
    ].join('\n');
  }
  return [
    `*הכנות ליום ${DAY_NAMES[tomorrow]}:*`,
    ...noteLines,
    ...l.preps.map(it => '• ' + itemText(it)),
    '',
    '*קבוע:*',
    ...l.fixed.map(it => '• ' + itemText(it)),
    '',
    '*ניקיון:*',
    ...l.cleaning.map(it => '• ' + itemText(it)),
  ].join('\n');
}

// ---------- 10. לשוניות ומעברים מונפשים ----------
const TABS = ['count', 'list', 'dash', 'settings'];
let current = 'count';
let navToken = 0;

// מצב סופי בטוח: רק המסך הנוכחי מוצג, ובלי אנימציה שנשארה תקועה באמצע
// "סיימתי לספור" רק במסך הספירה (ולא בשבת). המרווח בתחתית הרשימה = גובה האזור התחתון
function updateDock() {
  $('to-list-btn').hidden = current !== 'count' || noCountToday;
  document.documentElement.style.setProperty('--dock-h', $('dock').offsetHeight + 'px');
}

function settleScreens() {
  document.querySelectorAll('.screen').forEach(s => {
    const show = s.id === 'screen-' + current;
    if (!show) s.getAnimations().forEach(a => a.cancel());
    s.hidden = !show;
  });
}

async function go(name) {
  if (name === current) { window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); return; }
  const from = $('screen-' + current);
  const to = $('screen-' + name);
  // לשונית משמאל (במימין-לשמאל) = המסך החדש נכנס משמאל, הישן יוצא ימינה
  const dir = TABS.indexOf(name) > TABS.indexOf(current) ? 1 : -1;
  current = name;
  const token = ++navToken;
  buzz(6);

  document.querySelectorAll('.tab').forEach(t => {
    if (t.dataset.screen === name) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  if (name === 'list') renderList();
  if (name === 'dash') renderDashboard(); // dashboard.js
  updateDock();

  if (!reduceMotion()) {
    from.getAnimations().forEach(a => a.cancel());
    await from.animate(
      [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${36 * dir}px)` }],
      { duration: 140, easing: 'ease-in' }
    ).finished.catch(() => {});
    if (token !== navToken) return; // לחצו על לשונית אחרת באמצע
  }

  document.querySelectorAll('.screen').forEach(s => { s.hidden = s !== to; });
  window.scrollTo(0, 0);

  if (!reduceMotion()) {
    to.getAnimations().forEach(a => a.cancel());
    await to.animate(
      [{ opacity: 0, transform: `translateX(${-36 * dir}px)` }, { opacity: 1, transform: 'translateX(0)' }],
      { duration: 280, easing: 'cubic-bezier(.2, .8, .2, 1)' }
    ).finished.catch(() => {});
  }
  if (token === navToken) settleScreens(); // תמיד לסיים עם המסך הנכון גלוי
}

document.querySelectorAll('.tab').forEach(t => { t.onclick = () => go(t.dataset.screen); });
$('to-list-btn').onclick = () => go('list');

// ---------- 11. הגדרות: שם ותצוגה ----------
$('name-form').onsubmit = e => {
  e.preventDefault();
  const name = $('settings-name').value.trim();
  if (!name) return;
  saveName(name);
  $('settings-name').blur();
  toast('השם נשמר ✓', 1800);
};

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#14123A' : '#FBF8F1';
  document.querySelectorAll('[data-theme-choice]').forEach(b => {
    b.setAttribute('aria-checked', String(b.dataset.themeChoice === theme));
  });
}
document.querySelectorAll('[data-theme-choice]').forEach(b => {
  b.onclick = () => { applyTheme(b.dataset.themeChoice); buzz(); };
});

// ---------- 12. שיתוף + הפעלה ----------
// חלון השיתוף של הטלפון (וואטסאפ, הודעה...), והאפליקציה נשארת פתוחה מאחור.
// אין חלון שיתוף? פותחים את וואטסאפ בלשונית חדשה.
$('share-btn').onclick = async () => {
  const text = shareText();
  if (navigator.share) {
    try { await navigator.share({ text }); return; }
    catch (e) { if (e.name === 'AbortError') return; } // ביטלו את השיתוף: לא עושים כלום
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
};

// חוזרים לאפליקציה אחרי זמן: מעדכנים ברכה, ואם התחיל יום חדש, טוענים מחדש
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (dayKey(workDay(new Date())) !== dayKey(realNow)) location.reload(); // התחיל יום עבודה חדש (אחרי 04:00)
  else renderHeader();
});

// ---------- 13. הערות לכל יום ----------
// הערה חדשה הולכת ליום הרשימה (בשבת: ליום ראשון, כי listDate = מחר)
const noteDate = listDate;
const noteDayLabel = `ליום ${DAY_NAMES[noteDate.getDay()]}`;

// פתקים צהובים בראש הרשימה
function renderDayNotes() {
  const box = $('day-notes');
  box.innerHTML = '';
  dayNotes().forEach(note => {
    const done = isNoteDone(note, listDate);
    const card = document.createElement('div');
    card.className = 'sticky-note' + (done ? ' done' : '');

    const label = document.createElement('label');
    label.className = 'sn-check';
    label.innerHTML = `<input type="checkbox">
      <span class="checkmark" aria-hidden="true"><svg class="icon"><use href="#i-check"/></svg></span>
      <span class="sn-body"><span class="sn-text"></span></span>`;
    label.querySelector('.sn-text').textContent = note.text; // textContent: מה שהמשתמש כתב לא הופך לקוד
    const cb = label.querySelector('input');
    cb.checked = done;
    cb.onchange = () => {
      toggleNoteDone(note, listDate);
      saveNotes(notes);
      recordToday();
      card.classList.toggle('done', cb.checked);
      buzz(cb.checked ? 15 : 8);
      updateProgress();
    };
    if (note.weekday !== null) { // הערה שחוזרת: תווית קטנה מתחת לטקסט
      const tag = document.createElement('span');
      tag.className = 'sn-tag';
      tag.textContent = `🔁 כל ${DAY_NAMES[note.weekday]}`;
      label.querySelector('.sn-body').appendChild(tag);
    }
    card.appendChild(label);

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'sn-edit';
    edit.setAttribute('aria-label', 'ערוך הערה: ' + note.text);
    edit.textContent = '✏️';
    edit.onclick = () => openNoteSheet(note);
    card.appendChild(edit);

    box.appendChild(card);
  });
}

// "📝 2 הערות ליום שני" במסך הספירה
function renderNotesChip() {
  const n = dayNotes().length;
  const chip = $('count-notes-chip');
  chip.hidden = n === 0;
  chip.textContent = n === 1 ? `📌 הערה אחת ${noteDayLabel}` : `📌 ${n} הערות ${noteDayLabel}`;
}

function refreshNotes() {
  renderNotesChip();
  if (current === 'list') { renderDayNotes(); updateProgress(); }
}

// החלונית
let editingNote = null;

function updateSheetDay() {
  const iso = $('note-date').value;
  if (!iso) return;
  const day = DAY_NAMES[parseIso(iso).getDay()];
  $('note-day-name').textContent = `יום ${day}`;
  $('note-repeat-label').textContent = `חוזר כל שבוע, כל ${day}`;
}

function openNoteSheet(note = null) {
  editingNote = note;
  $('note-sheet-title').textContent = note ? 'עריכת הערה' : `הערה ${noteDayLabel}`;
  $('note-text').value = note ? note.text : '';
  $('note-date').value = note ? (note.date || note.from) : isoDate(noteDate);
  // הערה חדשה: לא לתאריך שעבר. עריכה של הערה ישנה/חוזרת: בלי הגבלה, אחרת השמירה נחסמת
  if (note) $('note-date').removeAttribute('min'); else $('note-date').min = isoDate(now);
  $('note-repeat').checked = !!note && note.weekday !== null;
  $('note-delete').hidden = !note;
  updateSheetDay();
  const sheet = $('note-sheet');
  sheet.showModal();
  if (!reduceMotion()) {
    sheet.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }],
      { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }
  setTimeout(() => $('note-text').focus(), 50);
}

async function closeNoteSheet() {
  const sheet = $('note-sheet');
  if (!sheet.open) return;
  if (!reduceMotion()) {
    await sheet.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }],
      { duration: 220, easing: 'ease-in' }).finished.catch(() => {});
  }
  sheet.close();
}

// מקלדת באייפון: מעלים את החלונית מעל המקלדת ומקטינים אותה לחלק הגלוי של המסך
function fitSheetToKeyboard() {
  const sheet = $('note-sheet');
  const vv = window.visualViewport;
  if (!sheet.open || !vv) return;
  const hidden = Math.max(0, window.innerHeight - vv.height - vv.offsetTop); // כמה מהמסך המקלדת מכסה
  sheet.style.marginBottom = hidden + 'px';
  sheet.style.maxHeight = (vv.height - 12) + 'px';
  const focused = document.activeElement;
  if (focused && sheet.contains(focused)) focused.scrollIntoView({ block: 'nearest' });
}
if (window.visualViewport) {
  visualViewport.addEventListener('resize', fitSheetToKeyboard);
  visualViewport.addEventListener('scroll', fitSheetToKeyboard);
}
$('note-sheet').addEventListener('close', () => { $('note-sheet').style.marginBottom = ''; $('note-sheet').style.maxHeight = ''; });

$('note-date').oninput = updateSheetDay;
$('note-cancel').onclick = closeNoteSheet;
// לחיצה על הרקע הכהה מסביב סוגרת
$('note-sheet').onclick = e => { if (e.target === $('note-sheet')) closeNoteSheet(); };
$('note-sheet').oncancel = e => { e.preventDefault(); closeNoteSheet(); }; // מקש Esc

$('note-form').onsubmit = e => {
  e.preventDefault();
  const text = $('note-text').value.trim();
  const iso = $('note-date').value;
  if (!text || !iso) return;
  const repeat = $('note-repeat').checked;
  if (editingNote) {
    const fresh = makeNote(text, iso, repeat);
    Object.assign(editingNote, { text: fresh.text, date: fresh.date, weekday: fresh.weekday, from: fresh.from });
  } else {
    notes.push(makeNote(text, iso, repeat));
  }
  saveNotes(notes);
  buzz(15);
  closeNoteSheet();
  refreshNotes();
  toast(editingNote ? 'ההערה עודכנה ✓' : 'ההערה נשמרה ✓', 1800);
};

// מחיקה בלי "בטוח?": מוחקים מיד, ו"בטל" למשך 5 שניות
$('note-delete').onclick = () => {
  const note = editingNote;
  const index = notes.indexOf(note);
  if (index < 0) return;
  notes.splice(index, 1);
  saveNotes(notes);
  closeNoteSheet();
  refreshNotes();
  toast('ההערה נמחקה', 5000, {
    label: 'בטל',
    // מחזירים לסוף (אינדקס ישן כבר לא נכון אם בינתיים נוספה/נמחקה הערה). לא מחזירים פעמיים.
    fn: () => { if (!notes.includes(note)) notes.push(note); saveNotes(notes); refreshNotes(); },
  });
};

document.querySelectorAll('[data-open-note]').forEach(b => { b.onclick = () => openNoteSheet(); });
document.querySelectorAll('.note-btn-label').forEach(el => { el.textContent = `הערה ${noteDayLabel}`; });
$('count-notes-chip').onclick = () => go('list');

// ---------- 14. עבודה בלי קליטה (sw.js) ----------
// אם כבר יש עוזר פעיל ונכנס עוזר חדש = עלתה גרסה חדשה. מציעים לרענן (לא מרעננים לבד באמצע ספירה)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) toast('יש גרסה חדשה של האפליקציה', 10000, { label: 'רענן', fn: () => location.reload() });
  });
}

applyTheme(localStorage.getItem('theme') || 'light');
renderHeader();
renderCount();
renderNotesChip();
updateDock();
new ResizeObserver(updateDock).observe($('dock')); // גודל טקסט / סיבוב מסך משנים את הגובה
setupWelcome();
