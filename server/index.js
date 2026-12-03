import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { Server } from 'socket.io';
import {
  AVATARS,
  createRoom,
  addPlayer,
  startGame,
  updateDraftClues,
  submitClues,
  forceHourglassExpire,
  updateDraftGuess,
  submitGuess,
  markReadyForNext,
  updateTiebreakerDraft,
  submitTiebreakerWords,
  updateTeamNote,
  getPauseState,
  buildClientState,
  generateRoomCode,
  generateId,
  shuffle,
} from './gameEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = process.env.PORT || 3000;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingInterval: 15000,
  pingTimeout: 30000,
});

app.use(express.json());

// Health check endpoint (Render, Railway, Fly.io vb. için)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'ŞİFRELEYİCİ Online Server',
    activeRooms: rooms.size,
    uptime: Math.floor(process.uptime()),
  });
});

// Production'da derlenmiş frontend'i sun
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Bellek içi oda deposu ve kum saati zamanlayıcıları
const rooms = new Map(); // roomCode -> room
const hourglassTimers = new Map(); // roomCode -> timeoutId

function clearRoomTimer(roomCode) {
  const existing = hourglassTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    hourglassTimers.delete(roomCode);
  }
}

function scheduleHourglassMs(room, durationMs) {
  clearRoomTimer(room.code);
  const timer = setTimeout(() => {
    hourglassTimers.delete(room.code);
    if (getPauseState(room).paused) return;
    const expired = forceHourglassExpire(room);
    if (expired) {
      addSystemChat(room, 'public', '⏳ Kum saati doldu! Eksik kalan ipuçları otomatik gönderildi.');
      syncPauseAndTimer(room);
      broadcastRoomState(room, { sound: 'timer_end' });
    }
  }, Math.max(250, durationMs) + 200);
  hourglassTimers.set(room.code, timer);
}

function scheduleHourglass(room, durationSeconds) {
  scheduleHourglassMs(room, durationSeconds * 1000);
}

function syncPauseAndTimer(room) {
  const pauseState = getPauseState(room);
  const hg = room.game?.hourglass;

  if (pauseState.paused) {
    if (hg?.active && !hg.paused) {
      hg.pausedRemainingMs = Math.max(1000, hg.endsAt - Date.now());
      hg.paused = true;
      clearRoomTimer(room.code);
    }
    if (!room.wasPaused) {
      room.wasPaused = true;
      const names = pauseState.reasons.map((r) => `${r.name} (${r.roleLabel})`).join(', ');
      addSystemChat(room, 'public', `⏸️ Oyun duraklatıldı! Beklenen kritik oyuncu: ${names}`);
    }
  } else {
    if (hg?.active && hg.paused) {
      const rem = hg.pausedRemainingMs || hg.durationSeconds * 1000;
      hg.endsAt = Date.now() + rem;
      hg.paused = false;
      delete hg.pausedRemainingMs;
      scheduleHourglassMs(room, rem);
    }
    if (room.wasPaused) {
      room.wasPaused = false;
      addSystemChat(room, 'public', '▶️ Kritik oyuncu geri döndü! Oyun kaldığı yerden devam ediyor.');
    }
  }

  return pauseState;
}

function addSystemChat(room, channel, text) {
  const msg = {
    id: generateId('msg'),
    system: true,
    text,
    timestamp: Date.now(),
  };
  if (channel === 'public') {
    room.chat.public.push(msg);
    if (room.chat.public.length > 100) room.chat.public.shift();
  } else if (channel === 'white' || channel === 'black') {
    room.chat[channel].push(msg);
    if (room.chat[channel].length > 100) room.chat[channel].shift();
  }
}

function broadcastRoomState(room, meta = null) {
  for (const player of room.players) {
    if (player.socketId) {
      const sock = io.sockets.sockets.get(player.socketId);
      if (sock) {
        sock.emit('room_state', buildClientState(room, player.id));
        if (meta?.sound) {
          sock.emit('sound_cue', meta.sound);
        }
      }
    }
  }
}

function getSocketContext(socket) {
  const { roomCode, playerId } = socket.data || {};
  if (!roomCode || !playerId) return null;
  const room = rooms.get(roomCode);
  if (!room) return null;
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return null;
  return { room, player };
}

// 6 saatten eski boş odaları temizle
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected && now - room.createdAt > 6 * 60 * 60 * 1000) {
      clearRoomTimer(code);
      rooms.delete(code);
    }
  }
}, 15 * 60 * 1000);

io.on('connection', (socket) => {
  // 1) Yeni Oda Oluştur
  socket.on('create_room', ({ name, avatar } = {}, cb) => {
    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (!cleanName) {
      return cb?.({ error: 'Lütfen bir oyuncu adı girin.' });
    }
    const roomCode = generateRoomCode(new Set(rooms.keys()));
    const { room, hostId, hostToken } = createRoom(roomCode, cleanName, avatar);
    const host = room.players[0];
    host.socketId = socket.id;
    host.connected = true;

    rooms.set(roomCode, room);
    socket.data.roomCode = roomCode;
    socket.data.playerId = hostId;
    socket.join(roomCode);

    addSystemChat(room, 'public', `🎉 ${host.name} odayı oluşturdu! Oda Kodu: ${roomCode}`);

    const state = buildClientState(room, hostId);
    cb?.({ ok: true, roomCode, playerId: hostId, token: hostToken, state });
    broadcastRoomState(room);
  });

  // 2) Var Olan Odaya Katıl
  socket.on('join_room', ({ roomCode, name, avatar } = {}, cb) => {
    const code = typeof roomCode === 'string' ? roomCode.trim().toUpperCase() : '';
    const room = rooms.get(code);
    if (!room) {
      return cb?.({ error: `"${code}" kodlu bir oda bulunamadı. Kodu kontrol edin.` });
    }

    const res = addPlayer(room, name || '', avatar);
    if (res.error) {
      return cb?.({ error: res.error });
    }

    const player = res.player;
    player.socketId = socket.id;
    player.connected = true;

    socket.data.roomCode = code;
    socket.data.playerId = player.id;
    socket.join(code);

    if (res.rejoined) {
      addSystemChat(room, 'public', `🔄 ${player.name} aynı adıyla oyuna geri döndü!`);
      syncPauseAndTimer(room);
    } else {
      addSystemChat(room, 'public', `👋 ${player.name} odaya katıldı!`);
    }

    const state = buildClientState(room, player.id);
    cb?.({ ok: true, roomCode: code, playerId: player.id, token: player.token, rejoined: Boolean(res.rejoined), state });
    broadcastRoomState(room, { sound: 'join' });
  });

  // 3) Oturumu Geri Yükle (Sayfa yenileme / bağlantı kopması sonrası)
  socket.on('reconnect_room', ({ roomCode, token } = {}, cb) => {
    const code = typeof roomCode === 'string' ? roomCode.trim().toUpperCase() : '';
    const room = rooms.get(code);
    if (!room) {
      return cb?.({ error: 'Oda artık mevcut değil.' });
    }
    const player = room.players.find((p) => p.token === token);
    if (!player) {
      return cb?.({ error: 'Oturum bulunamadı.' });
    }

    const wasOffline = !player.connected;
    player.socketId = socket.id;
    player.connected = true;
    socket.data.roomCode = code;
    socket.data.playerId = player.id;
    socket.join(code);

    if (wasOffline && room.phase !== 'lobby') {
      addSystemChat(room, 'public', `🔄 ${player.name} tekrar bağlandı!`);
    }
    syncPauseAndTimer(room);

    const state = buildClientState(room, player.id);
    cb?.({ ok: true, roomCode: code, playerId: player.id, token: player.token, state });
    broadcastRoomState(room);
  });

  // 4) Odadan Çık
  socket.on('leave_room', (_payload, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ ok: true });
    const { room, player } = ctx;

    socket.leave(room.code);
    socket.data.roomCode = null;
    socket.data.playerId = null;

    if (room.phase === 'lobby') {
      room.players = room.players.filter((p) => p.id !== player.id);
      addSystemChat(room, 'public', `🚪 ${player.name} odadan ayrıldı.`);
      if (room.players.length === 0) {
        clearRoomTimer(room.code);
        rooms.delete(room.code);
        return cb?.({ ok: true });
      }
      if (room.hostId === player.id) {
        room.hostId = room.players[0].id;
        addSystemChat(room, 'public', `👑 Yeni oda kurucusu: ${room.players[0].name}`);
      }
    } else {
      player.connected = false;
      player.socketId = null;
      addSystemChat(room, 'public', `⚠️ ${player.name} oyundan çıktı (aynı isimle geri katılabilir).`);
      syncPauseAndTimer(room);
    }

    broadcastRoomState(room);
    cb?.({ ok: true });
  });

  // 5) Takım Değiştir (Lobi)
  socket.on('switch_team', ({ team, targetPlayerId } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bağlantısı bulunamadı.' });
    const { room, player } = ctx;
    if (room.phase !== 'lobby') return cb?.({ error: 'Oyun başladıktan sonra takım değiştirilemez.' });
    if (team !== 'white' && team !== 'black') return cb?.({ error: 'Geçersiz takım.' });

    const target = targetPlayerId && player.id === room.hostId
      ? room.players.find((p) => p.id === targetPlayerId)
      : player;

    if (!target) return cb?.({ error: 'Oyuncu bulunamadı.' });
    target.team = team;
    broadcastRoomState(room, { sound: 'click' });
    cb?.({ ok: true });
  });

  // 6) Lobi Ayarlarını Güncelle (Mod, Takım Adları, Kum Saati)
  socket.on('update_lobby', ({ mode, teamNames, settings } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;
    if (room.phase !== 'lobby') return cb?.({ error: 'Sadece lobide ayar değiştirilebilir.' });

    const isHost = player.id === room.hostId;

    if (mode && isHost && (mode === 'standard' || mode === 'three_player')) {
      room.mode = mode;
      if (mode === 'three_player') {
        room.teamNames.black = 'Araya Giren';
        // 3 kişi varsa otomatik 2 Beyaz + 1 Araya Giren düzenle
        if (room.players.length === 3) {
          room.players[0].team = 'white';
          room.players[1].team = 'white';
          room.players[2].team = 'black';
        }
      } else if (room.teamNames.black === 'Araya Giren') {
        room.teamNames.black = 'Siyah Takım';
      }
    }

    if (teamNames && typeof teamNames === 'object') {
      if (typeof teamNames.white === 'string' && (isHost || player.team === 'white')) {
        const clean = teamNames.white.trim().slice(0, 24);
        if (clean) room.teamNames.white = clean;
      }
      if (typeof teamNames.black === 'string' && (isHost || player.team === 'black')) {
        const clean = teamNames.black.trim().slice(0, 24);
        if (clean) room.teamNames.black = clean;
      }
    }

    if (settings && isHost && typeof settings === 'object') {
      if (typeof settings.enableHourglass === 'boolean') {
        room.settings.enableHourglass = settings.enableHourglass;
      }
      if (typeof settings.hourglassSeconds === 'number') {
        const clamped = Math.max(15, Math.min(300, Math.round(settings.hourglassSeconds)));
        room.settings.hourglassSeconds = clamped;
      }
    }

    broadcastRoomState(room);
    cb?.({ ok: true });
  });

  // 7) Takımları Rastgele Dağıt (Host)
  socket.on('shuffle_teams', (_payload, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;
    if (room.phase !== 'lobby' || player.id !== room.hostId) {
      return cb?.({ error: 'Sadece oda kurucusu lobide takımları karıştırabilir.' });
    }
    const shuffled = shuffle(room.players);
    if (room.mode === 'three_player' && shuffled.length === 3) {
      shuffled[0].team = 'white';
      shuffled[1].team = 'white';
      shuffled[2].team = 'black';
    } else {
      const half = Math.ceil(shuffled.length / 2);
      shuffled.forEach((p, idx) => {
        p.team = idx < half ? 'white' : 'black';
      });
    }
    addSystemChat(room, 'public', '🎲 Takımlar rastgele karıştırıldı!');
    broadcastRoomState(room, { sound: 'shuffle' });
    cb?.({ ok: true });
  });

  // 8) Oyuncuyu Odadan Çıkar (Host, Lobi)
  socket.on('kick_player', ({ targetPlayerId } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;
    if (room.phase !== 'lobby' || player.id !== room.hostId) {
      return cb?.({ error: 'Yetkiniz yok.' });
    }
    if (targetPlayerId === player.id) return cb?.({ error: 'Kendinizi çıkaramazsınız.' });
    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!target) return cb?.({ error: 'Oyuncu bulunamadı.' });

    if (target.socketId) {
      const targetSock = io.sockets.sockets.get(target.socketId);
      if (targetSock) {
        targetSock.emit('kicked', { message: 'Oda kurucusu sizi odadan çıkardı.' });
        targetSock.leave(room.code);
        targetSock.data.roomCode = null;
        targetSock.data.playerId = null;
      }
    }
    room.players = room.players.filter((p) => p.id !== targetPlayerId);
    addSystemChat(room, 'public', `🚫 ${target.name} odadan çıkarıldı.`);
    broadcastRoomState(room);
    cb?.({ ok: true });
  });

  // 9) Oyunu Başlat (Host)
  socket.on('start_game', (_payload, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;
    if (player.id !== room.hostId) {
      return cb?.({ error: 'Oyunu sadece oda kurucusu başlatabilir.' });
    }
    const res = startGame(room);
    if (res.error) return cb?.({ error: res.error });

    clearRoomTimer(room.code);
    room.wasPaused = false;
    addSystemChat(room, 'public', '🚀 ŞİFRELEYİCİ başladı! 1. Tur: Şifreleyiciler ipuçlarını hazırlıyor...');
    syncPauseAndTimer(room);
    broadcastRoomState(room, { sound: 'game_start' });
    cb?.({ ok: true });
  });

  // 10) Taslak İpuçlarını Canlı Kaydet (Kum saati bitince otomatik gönderim için)
  socket.on('draft_clues', ({ clues } = {}) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return;
    updateDraftClues(ctx.room, ctx.player.id, clues);
  });

  // 11) İpuçlarını Gönder
  socket.on('submit_clues', ({ clues } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;

    if (getPauseState(room).paused) {
      return cb?.({ error: 'Oyun şu an duraklatıldı! Kritik oyuncunun geri dönmesi bekleniyor.' });
    }

    const res = submitClues(room, player.id, clues);
    if (res.error) return cb?.({ error: res.error });

    if (res.clearHourglass) {
      clearRoomTimer(room.code);
    }
    if (res.startHourglass) {
      scheduleHourglass(room, res.duration);
      const teamLabel = room.teamNames[player.team];
      const durLabel = res.duration >= 60 && res.duration % 60 === 0
        ? `${res.duration / 60} dakikalık`
        : `${res.duration} saniyelik`;
      addSystemChat(room, 'public', `⏳ ${teamLabel} ipuçlarını tamamladı! ${durLabel} Kum Saati başladı!`);
      syncPauseAndTimer(room);
      broadcastRoomState(room, { sound: 'hourglass_start' });
    } else if (res.phaseChanged) {
      addSystemChat(room, 'public', `📢 İpuçları hazır! Sıra ${room.teamNames.white} şifresini çözmekte!`);
      syncPauseAndTimer(room);
      broadcastRoomState(room, { sound: 'clues_ready' });
    } else {
      syncPauseAndTimer(room);
      broadcastRoomState(room, { sound: 'clue_submit' });
    }

    cb?.({ ok: true });
  });

  // 12) Takım Tahmin Taslağını Canlı Senkronize Et
  socket.on('draft_guess', ({ guess } = {}) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    const res = updateDraftGuess(room, player.id, guess);
    if (res.ok) {
      // Sadece o takımdaki oyunculara anında gönder
      for (const p of room.players) {
        if (p.team === res.scopeTeam && p.socketId) {
          const sock = io.sockets.sockets.get(p.socketId);
          if (sock) sock.emit('room_state', buildClientState(room, p.id));
        }
      }
    }
  });

  // 13) Takım Tahminini Kilitle
  socket.on('submit_guess', ({ guess } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;

    if (getPauseState(room).paused) {
      return cb?.({ error: 'Oyun şu an duraklatıldı! Kritik oyuncunun geri dönmesi bekleniyor.' });
    }

    const res = submitGuess(room, player.id, guess);
    if (res.error) return cb?.({ error: res.error });

    syncPauseAndTimer(room);
    if (res.resolved) {
      const revealedTeam = room.phase === 'reveal_white' ? 'white' : 'black';
      const outcome = room.game.currentRound[revealedTeam].outcome;
      const sound = outcome.interceptCorrect
        ? 'intercept_win'
        : !outcome.ownCorrect
          ? 'miscommunication'
          : 'decode_success';
      broadcastRoomState(room, { sound });
    } else {
      broadcastRoomState(room, { sound: 'guess_lock' });
    }

    cb?.({ ok: true });
  });

  // 14) Sonuç Ekranında "Devam Et"
  socket.on('ready_next', ({ forceByHost } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;

    if (getPauseState(room).paused) {
      return cb?.({ error: 'Oyun şu an duraklatıldı! Kritik oyuncunun geri dönmesi bekleniyor.' });
    }

    const prevPhase = room.phase;
    const res = markReadyForNext(room, player.id, { forceByHost: Boolean(forceByHost) });
    if (res.error) return cb?.({ error: res.error });

    if (res.advanced) {
      let sound = 'next_phase';
      if (room.phase === 'game_over') sound = 'victory';
      else if (room.phase === 'tiebreaker_words') sound = 'hourglass_start';
      else if (room.phase === 'writing_clues') {
        addSystemChat(room, 'public', `🔄 ${room.game.roundNumber}. Tur başladı! Yeni Şifreleyiciler seçildi.`);
      } else if (prevPhase === 'reveal_white' && room.phase === 'guessing_black') {
        addSystemChat(room, 'public', `📢 Şimdi sıra ${room.teamNames.black} ipuçlarını çözmekte!`);
      }
      syncPauseAndTimer(room);
      broadcastRoomState(room, { sound });
    } else {
      broadcastRoomState(room);
    }

    cb?.({ ok: true });
  });

  // 15) Rakip Kelime Notları (Ortak Takım Karalama Alanı)
  socket.on('update_team_note', ({ slot, text } = {}) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    const res = updateTeamNote(room, player.id, slot, text);
    if (res.ok) {
      for (const p of room.players) {
        if (p.team === res.team && p.socketId) {
          const sock = io.sockets.sockets.get(p.socketId);
          if (sock) sock.emit('room_state', buildClientState(room, p.id));
        }
      }
    }
  });

  // 16) Beraberlik Bozma Kelime Taslağı & Gönderimi
  socket.on('draft_tiebreaker', ({ words } = {}) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    const res = updateTiebreakerDraft(room, player.id, words);
    if (res.ok) {
      for (const p of room.players) {
        if (p.team === res.team && p.socketId) {
          const sock = io.sockets.sockets.get(p.socketId);
          if (sock) sock.emit('room_state', buildClientState(room, p.id));
        }
      }
    }
  });

  socket.on('submit_tiebreaker', ({ words } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;
    if (getPauseState(room).paused) {
      return cb?.({ error: 'Oyun şu an duraklatıldı! Kritik oyuncunun geri dönmesi bekleniyor.' });
    }
    const res = submitTiebreakerWords(room, player.id, words);
    if (res.error) return cb?.({ error: res.error });

    syncPauseAndTimer(room);
    broadcastRoomState(room, { sound: res.finished ? 'victory' : 'guess_lock' });
    cb?.({ ok: true });
  });

  // 17) Sohbet (Genel + Gizli Takım Sohbeti)
  socket.on('send_chat', ({ channel, text } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;

    const clean = typeof text === 'string' ? text.trim().slice(0, 240) : '';
    if (!clean) return cb?.({ error: 'Boş mesaj gönderilemez.' });

    const targetChannel = channel === 'team' ? 'team' : 'public';

    // Kural 7 Adım 4: Şifreleyici kendi takımının tahmin aşamasında tartışmaya katılamaz!
    if (targetChannel === 'team' && room.game?.currentRound) {
      const cr = room.game.currentRound;
      if (
        (room.phase === 'guessing_white' && cr.white.encryptorId === player.id) ||
        (room.phase === 'guessing_black' && cr.black?.encryptorId === player.id)
      ) {
        return cb?.({
          error: 'Kural gereği Şifreleyici kendi ipuçları çözülürken takım sohbetine yazamaz!',
        });
      }
    }

    const msg = {
      id: generateId('msg'),
      playerId: player.id,
      name: player.name,
      avatar: player.avatar,
      team: player.team,
      text: clean,
      timestamp: Date.now(),
    };

    if (targetChannel === 'public') {
      room.chat.public.push(msg);
      if (room.chat.public.length > 100) room.chat.public.shift();
      broadcastRoomState(room);
    } else {
      room.chat[player.team].push(msg);
      if (room.chat[player.team].length > 100) room.chat[player.team].shift();
      for (const p of room.players) {
        if (p.team === player.team && p.socketId) {
          const sock = io.sockets.sockets.get(p.socketId);
          if (sock) sock.emit('room_state', buildClientState(room, p.id));
        }
      }
    }

    cb?.({ ok: true });
  });

  // 18) Yeni Oyun / Lobiye Dön (Host)
  socket.on('play_again', ({ returnToLobby } = {}, cb) => {
    const ctx = getSocketContext(socket);
    if (!ctx) return cb?.({ error: 'Oda bulunamadı.' });
    const { room, player } = ctx;
    if (player.id !== room.hostId) {
      return cb?.({ error: 'Sadece oda kurucusu yeni oyun başlatabilir.' });
    }
    clearRoomTimer(room.code);
    room.wasPaused = false;
    if (returnToLobby) {
      room.phase = 'lobby';
      room.game = null;
      addSystemChat(room, 'public', '🏠 Lobiye dönüldü. Takımları düzenleyip yeni oyun başlatabilirsiniz!');
      broadcastRoomState(room, { sound: 'click' });
      return cb?.({ ok: true });
    }
    const res = startGame(room);
    if (res.error) return cb?.({ error: res.error });
    addSystemChat(room, 'public', '✨ Yeni oyun yeni gizli kelimelerle başladı! Bol şans!');
    broadcastRoomState(room, { sound: 'game_start' });
    cb?.({ ok: true });
  });

  // Bağlantı koptuğunda
  socket.on('disconnect', () => {
    const ctx = getSocketContext(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.socketId === socket.id) {
      player.connected = false;
      player.socketId = null;
      if (room.phase !== 'lobby') {
        addSystemChat(room, 'public', `⚠️ ${player.name} bağlantıyı kaybetti (aynı isimle geri dönebilir).`);
        syncPauseAndTimer(room);
      }
      broadcastRoomState(room);
    }
  });
});

server.listen(PORT, () => {
  console.log(`🔐 ŞİFRELEYİCİ sunucusu http://localhost:${PORT} adresinde çalışıyor!`);
});
