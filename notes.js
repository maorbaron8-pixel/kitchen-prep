// notes.js — מחברת ההערות: שומרת הערות ומחליטה איזו הערה שייכת לאיזה יום.
// אין כאן מסך. את המסך מצייר app.js.
//
// הערה אחת נראית ככה:
// {
//   id: 'n1734000000000',      מזהה ייחודי
//   text: 'אירוע 40 איש',      מה כתוב
//   date: '2026-12-14',        לאיזה יום (הערה חד-פעמית)
//   weekday: null,             או: מספר יום (0-6) להערה שחוזרת כל שבוע
//   from: '2026-12-10',        מאיזה יום ההערה בתוקף (חשוב להערה חוזרת)
//   done: ['2026-12-14'],      באילו ימים סומנה כבוצעה
//   created: '2026-12-10T21:30:00.000Z'
// }

const NOTES_KEY = 'notes';

// תאריך בפורמט קבוע 2026-12-14 (לפי השעון של הטלפון, לא לפי לונדון)
function isoDate(d) {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// '2026-12-14' → Date (בצהריים, כדי שלא ייפול על שינוי שעון)
function parseIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

function loadNotes() {
  try { return JSON.parse(localStorage.getItem(NOTES_KEY)) || []; }
  catch { return []; }
}

function saveNotes(notes) {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}

// כל ההערות של יום מסוים: החד-פעמיות של התאריך + החוזרות של אותו יום בשבוע
function notesForDate(notes, date) {
  const iso = isoDate(date);
  return notes.filter(n =>
    n.weekday !== null && n.weekday !== undefined
      ? n.weekday === date.getDay() && iso >= n.from
      : n.date === iso
  );
}

function isNoteDone(note, date) {
  return note.done.includes(isoDate(date));
}

// מסמן / מבטל סימון ביום מסוים (בהערה חוזרת, כל שבוע מסמנים מחדש)
function toggleNoteDone(note, date) {
  const iso = isoDate(date);
  note.done = note.done.includes(iso) ? note.done.filter(d => d !== iso) : [...note.done, iso];
}

// יוצר הערה חדשה. repeat = true → חוזרת כל שבוע ביום של התאריך, החל מהתאריך הזה
function makeNote(text, iso, repeat) {
  return {
    id: 'n' + Date.now(),
    text: text.trim(),
    date: repeat ? null : iso,
    weekday: repeat ? parseIso(iso).getDay() : null,
    from: iso,
    done: [],
    created: new Date().toISOString(),
  };
}
