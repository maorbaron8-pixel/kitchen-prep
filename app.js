// app.js — הסו-שף: קורא את דף הפאר (data.js) ואת הספירה, ומוציא רשימה למחר

const DEFAULT_STEP = 0.5; // לחיצה על + / − = חצי ליטר, אלא אם בהכנה כתוב step אחר

// ---------- 1. איזה יום היום ומחר ----------
const now = new Date();
const today = now.getDay();
// לבדיקה: index.html?day=1 מעמיד פנים שמחר יום שני
const forcedDay = new URLSearchParams(location.search).get('day');
const tomorrow = forcedDay !== null ? Number(forcedDay) : (today + 1) % 7;
const noPrepTomorrow = tomorrow === 5 || tomorrow === 6; // מחר שישי/שבת: אין הכנות
const targetKey = tomorrow === 4 ? 'thursday' : 'regular'; // מחר חמישי: יעדי חמישי

// ---------- 2. שמירה בטלפון (כל יום מתחיל נקי) ----------
const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
function load(name) {
  const saved = localStorage.getItem(`${name}-${dateKey}`);
  return saved ? JSON.parse(saved) : {};
}
function save(name, value) {
  localStorage.setItem(`${name}-${dateKey}`, JSON.stringify(value));
}
const counts = load('counts'); // כמה נשאר מכל הכנה. { 'טונה': 1.5, ... }
const checks = load('checks'); // אילו שורות סומנו בוי

// ---------- 3. עזרים קטנים ----------
const fmt = n => String(Math.round(n * 10) / 10); // 7.50000001 → 7.5
const $ = id => document.getElementById(id);

// היעד של הכנה למחר: מספר, NO_QTY, או undefined (לא מופיעה מחר)
function targetFor(prep) {
  if (prep.days && !prep.days.includes(tomorrow)) return undefined;
  return prep[targetKey];
}

// ---------- 4. מסך ספירה ----------
function renderCount() {
  $('count-title').textContent = `מה נשאר? — יום ${DAY_NAMES[today]} ${now.getDate()}/${now.getMonth() + 1}`;
  const box = $('count-list');
  box.innerHTML = '';

  if (noPrepTomorrow) {
    box.textContent = `מחר יום ${DAY_NAMES[tomorrow]}, אין הכנות 🎉`;
    $('make-list-btn').hidden = true;
    return;
  }

  PREPS.forEach(prep => {
    const target = targetFor(prep);
    if (typeof target !== 'number') return; // סופרים רק הכנות עם יעד

    const row = document.createElement('div');
    row.className = 'count-row';
    row.innerHTML = `
      <div>
        <div class="name">${prep.name}</div>
        <div class="target">יעד: ${target} ${prep.unit}</div>
      </div>
      <div class="stepper">
        <button data-dir="1">+</button>
        <span class="value">${fmt(counts[prep.name] || 0)}</span>
        <button data-dir="-1">−</button>
      </div>`;

    // לחיצה: מוסיפים/מורידים step, לא יורדים מתחת ל-0, ושומרים מיד
    row.querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        const step = prep.step || DEFAULT_STEP;
        const next = Math.max(0, (counts[prep.name] || 0) + step * Number(btn.dataset.dir));
        counts[prep.name] = next;
        save('counts', counts);
        row.querySelector('.value').textContent = fmt(next);
      };
    });
    box.appendChild(row);
  });
}

// ---------- 5. החישוב: מה להכין מחר ----------
function buildList() {
  const preps = [];
  PREPS.forEach(prep => {
    const target = targetFor(prep);
    if (target === undefined) return;            // לא מופיעה מחר
    const pass = prep.pass ? ' + פס' : '';
    if (target === NO_QTY) {                       // רק שם
      preps.push(prep.name + pass);
      return;
    }
    if (typeof target === 'string') {              // כמות קבועה, למשל '2 סירים'
      preps.push(`${prep.name}: ${target}${pass}`);
      return;
    }
    const need = target - (counts[prep.name] || 0); // יעד פחות מה שנשאר (לא מולא = 0)
    if (need <= 0) return;                           // יש מספיק
    preps.push(`${prep.name}: ${fmt(need)} ${prep.unit}${pass}`);
  });
  const cleaning = [...(CLEANING[tomorrow] || []), CLEANING_ALWAYS];
  return { preps, fixed: FIXED_TASKS, cleaning };
}

// ---------- 6. מסך רשימה ----------
function renderList() {
  const list = buildList();
  $('list-title').textContent = `הכנות ליום ${DAY_NAMES[tomorrow]}`;
  const box = $('prep-list');
  box.innerHTML = '';
  addSection(box, 'הכנות', list.preps);
  addSection(box, 'קבוע', list.fixed);
  addSection(box, 'ניקיון', list.cleaning);
}

function addSection(box, title, items) {
  const h = document.createElement('h2');
  h.textContent = title;
  box.appendChild(h);
  items.forEach(text => {
    const row = document.createElement('label'); // label: לחיצה על כל השורה מסמנת וי
    row.className = 'list-row';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!checks[text];
    row.classList.toggle('done', cb.checked);
    cb.onchange = () => {
      checks[text] = cb.checked;
      save('checks', checks);
      row.classList.toggle('done', cb.checked);
    };
    row.append(cb, text);
    box.appendChild(row);
  });
}

// ---------- 7. שיתוף בוואטסאפ ----------
function shareText() {
  const l = buildList();
  return [
    `*הכנות ליום ${DAY_NAMES[tomorrow]}:*`,
    ...l.preps.map(t => '• ' + t),
    '',
    '*קבוע:*',
    ...l.fixed.map(t => '• ' + t),
    '',
    '*ניקיון:*',
    ...l.cleaning.map(t => '• ' + t),
  ].join('\n');
}

// ---------- 8. מעבר בין מסכים + הפעלה ----------
function showScreen(name) {
  $('count-screen').hidden = name !== 'count';
  $('list-screen').hidden = name !== 'list';
  window.scrollTo(0, 0);
}

$('make-list-btn').onclick = () => { renderList(); showScreen('list'); };
$('back-btn').onclick = () => showScreen('count');
$('share-btn').onclick = () => {
  location.href = 'https://wa.me/?text=' + encodeURIComponent(shareText());
};

// באנר הזמנת גבינות: רק בימי הזמנה (לפי היום, לא מחר)
$('order-banner').hidden = !CHEESE_ORDER_DAYS.includes(today);

renderCount();
