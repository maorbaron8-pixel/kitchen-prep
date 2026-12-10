// history.js — יומן המשמרות: מה נספר, מה היה צריך להכין ומה סומן, בכל יום. ותובנות פשוטות.
// אין כאן מסך. את המסך מצייר dashboard.js.
//
// רשומה של יום אחד (המפתח = תאריך יום העבודה, למשל '2026-12-10'):
// {
//   workDate: '2026-12-10',   היום שבו ספרו
//   listDate: '2026-12-11',   היום שאליו ספרו
//   counted: { 'טונה': 1.5 },  כמה נשאר מכל הכנה
//   targets: { 'טונה': 2 },    מה היה היעד באותו יום
//   needs: [{ name, qty }],    מה היה צריך להכין
//   total: 27, done: 12,      כמה שורות ברשימה, וכמה סומנו
//   notes: 1                  כמה הערות היו
// }

const HISTORY_KEY = 'history';
const EDITLOG_KEY = 'editlog';
const KEEP_DAYS = 60;

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || {}; }
  catch { return {}; }
}

function saveHistory(h) {
  const keys = Object.keys(h).sort();
  keys.slice(0, Math.max(0, keys.length - KEEP_DAYS)).forEach(k => delete h[k]); // שומרים 60 ימים
  localStorage.setItem(HISTORY_KEY, JSON.stringify(h));
}

// שומר (או מעדכן) את הרשומה של יום אחד
function recordDay(entry) {
  const h = loadHistory();
  h[entry.workDate] = entry;
  saveHistory(h);
}

// n הימים האחרונים, מהחדש לישן. יום בלי ספירה = entry: null
function lastDays(h, endDate, n) {
  const days = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - i, 12);
    days.push({ date: d, iso: isoDate(d), entry: h[isoDate(d)] || null });
  }
  return days;
}

// תובנות: חישוב פשוט, בלי AI
// "נגמר" = ב-3 הספירות האחרונות שבהן ההכנה הייתה ברשימה, נשאר 0
// "נשאר הרבה" = ב-3 מתוך 5 הספירות האחרונות, נשאר לפחות כמו היעד
function insights(h) {
  const entries = Object.keys(h).sort().map(k => h[k]).filter(e => e && e.targets);
  const names = new Set(entries.flatMap(e => Object.keys(e.targets)));
  const out = [];
  names.forEach(name => {
    const seen = entries.filter(e => name in e.targets);    // הימים שבהם ההכנה נספרה
    const last3 = seen.slice(-3);
    if (last3.length === 3 && last3.every(e => (e.counted[name] || 0) === 0)) {
      out.push({ type: 'runs-out', name, text: `${name} נגמר 3 ספירות ברצף. אולי להעלות את היעד?` });
      return;
    }
    const last5 = seen.slice(-5);
    const plenty = last5.filter(e => (e.counted[name] || 0) >= e.targets[name]).length;
    if (plenty >= 3) {
      out.push({ type: 'leftover', name, text: `${name}: נשאר מספיק ב-${plenty} מתוך ${last5.length} הספירות האחרונות. אולי להוריד את היעד?` });
    }
  });
  return out;
}

// יומן עריכות: כל שינוי ביעדים/בהכנות (נכתב ממסך ההגדרות)
// { at: '2026-12-10T21:30:00Z', prep: 'טונה', what: 'יעד רגיל', from: 2, to: 3 }
function loadEditLog() {
  try { return JSON.parse(localStorage.getItem(EDITLOG_KEY)) || []; }
  catch { return []; }
}

function logEdit(change) {
  const log = loadEditLog();
  log.push({ at: new Date().toISOString(), ...change });
  localStorage.setItem(EDITLOG_KEY, JSON.stringify(log));
}
