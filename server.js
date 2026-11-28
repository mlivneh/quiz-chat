'use strict';
// צ'אט כיתתי לחידון: קבוצות שולחות תשובות, המורה רואה לפי זמן ומחלק נקודות.
// השרת לא שומר כלום על דיסק (ב-Render החינמי הדיסק נמחק). הניקוד נשמר בדפדפן של המורה.
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const ADMIN_PASS = (process.env.ADMIN_PASS || 'DEFAULT').trim();
const PORT = process.env.PORT || 3000;

const app = express();
const server = http.createServer(app);
const io = new Server(server);

let round = 0;          // מספר החידה הנוכחית (0 = עוד לא התחלנו)
let roundStart = Date.now();
let locked = false;     // נעילת שליחת תשובות בחידה הנוכחית
let messages = [];      // [{id, team, text, round, t}]
let nextId = 1;
const boot = Date.now().toString(36); // מזהים ייחודיים גם אחרי הפעלה מחדש של השרת

app.use(express.static(__dirname + '/public'));
app.get('/health', (req, res) => res.send('ok'));
app.get('/stats', (req, res) => res.json({ round, locked, messages: messages.length, lastMsgRound: messages.length ? messages[messages.length - 1].round : null, teachers: io.sockets.adapter.rooms.get('teachers')?.size || 0, teams: teamList().length, boot }));

io.on('connection', (socket) => {
  const role = socket.handshake.query.role;

  if (role === 'teacher') {
    if ((socket.handshake.query.pass || '').trim() !== ADMIN_PASS) {
      socket.emit('authError', 'סיסמה שגויה');
      return socket.disconnect(true);
    }
    socket.join('teachers');
    socket.emit('state', { round, roundStart, locked, messages, teams: teamList() });

    socket.on('sync', () => socket.emit('snapshot', { round, roundStart, locked, messages, teams: teamList() }));
    socket.on('lock', (v) => {
      locked = !!v;
      io.emit('round', { round, roundStart, locked });
    });
    socket.on('setRound', (n) => {
      round = Math.max(0, parseInt(n, 10) || 0);
      roundStart = Date.now();
      locked = false;
      io.emit('round', { round, roundStart, locked });
    });
    socket.on('reset', () => {
      messages = []; round = 0; roundStart = Date.now(); locked = false;
      io.emit('round', { round, roundStart, locked });
      io.to('teachers').emit('state', { round, roundStart, locked, messages, teams: teamList() });
    });
    return;
  }

  // קבוצה
  socket.on('join', (name) => {
    const team = String(name || '').replace(/<[^>]*>/g, '').trim().slice(0, 30);
    if (!team) return socket.emit('joinError', 'צריך שם קבוצה');
    socket.data.team = team;
    socket.emit('joined', { team, round, roundStart, locked });
    io.to('teachers').emit('teams', teamList());
  });

  socket.on('answer', (raw) => {
    const team = socket.data.team;
    if (!team) return;
    if (locked) return socket.emit('lockedError', 'התשובות לחידה הזו נסגרו');
    const text = String(raw || '').replace(/<[^>]*>/g, '').trim().slice(0, 300);
    if (!text) return;
    const msg = { id: boot + '-' + (nextId++), team, text, round, t: Date.now() };
    messages.push(msg);
    if (messages.length > 2000) messages.shift();
    io.to('teachers').emit('message', msg);
    socket.emit('sent', msg);
  });

  socket.on('disconnect', () => io.to('teachers').emit('teams', teamList()));
});

function teamList() {
  const names = new Set();
  for (const [, s] of io.of('/').sockets) if (s.data.team) names.add(s.data.team);
  return [...names];
}

server.listen(PORT, '0.0.0.0', () => console.log('quiz-chat listening on ' + PORT));
