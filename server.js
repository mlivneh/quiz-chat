'use strict';
// שרת חידון פשוט: בלי חיבור קבוע. הדפים שואלים את השרת כל 2 שניות מה המצב.
const express = require('express');
const ADMIN_PASS = (process.env.ADMIN_PASS || 'DEFAULT').trim();
const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use(express.static(__dirname + '/public'));

let round = 0, roundStart = Date.now(), locked = false;
let messages = [], nextId = 1;
const boot = Date.now().toString(36);
const seen = new Map();                       // שם קבוצה -> מתי נראתה לאחרונה

const clean = (s, n) => String(s || '').replace(/[<>]/g, '').trim().slice(0, n);
const pub = () => ({ round, roundStart, locked });
const activeTeams = () => [...seen].filter(([, t]) => Date.now() - t < 15000).map(([n]) => n);

app.get('/health', (req, res) => res.send('ok'));
app.get('/stats', (req, res) => res.json({ ...pub(), messages: messages.length, teams: activeTeams().length, boot }));

// ---- קבוצות ----
app.get('/api/state', (req, res) => {
  const team = clean(req.query.team, 30);
  if (team) seen.set(team, Date.now());
  res.json(pub());
});

app.post('/api/answer', (req, res) => {
  const team = clean(req.body.team, 30), text = clean(req.body.text, 300);
  const cid = clean(req.body.cid, 40), r = parseInt(req.body.round, 10);
  if (!team || !text) return res.status(400).json({ error: 'חסר שם קבוצה או תשובה', ...pub() });
  seen.set(team, Date.now());
  const dup = cid && messages.find(m => m.cid === cid);       // ניסיון חוזר של אותה שליחה
  if (dup) return res.json({ ok: true, msg: dup, ...pub() });
  if (round === 0) return res.json({ error: 'החידה עוד לא התחילה', ...pub() });
  if (locked || r !== round) return res.json({ error: 'התשובות לחידה הזו נסגרו', ...pub() });
  const msg = { id: boot + '-' + (nextId++), cid, team, text, round, t: Date.now() };
  messages.push(msg);
  if (messages.length > 2000) messages = messages.slice(-2000);
  res.json({ ok: true, msg, ...pub() });
});

// ---- מורה ----
function auth(req, res, next) {
  if (String(req.get('x-pass') || '').trim() !== ADMIN_PASS) return res.status(401).json({ error: 'סיסמה שגויה' });
  next();
}
app.get('/api/teacher/state', auth, (req, res) => res.json({ ...pub(), messages, teams: activeTeams() }));
app.post('/api/teacher/round', auth, (req, res) => {
  round = Math.max(0, parseInt(req.body.round, 10) || 0); roundStart = Date.now(); locked = false;
  res.json(pub());
});
app.post('/api/teacher/lock', auth, (req, res) => { locked = true; res.json(pub()); });
app.post('/api/teacher/reset', auth, (req, res) => {
  messages = []; round = 0; roundStart = Date.now(); locked = false; seen.clear();
  res.json(pub());
});

app.listen(PORT, '0.0.0.0', () => console.log('quiz-chat on port ' + PORT));
