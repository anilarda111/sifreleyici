import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

const PORT = 3456;
const URL = `http://localhost:${PORT}`;

const srv = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Server did not start')), 6000);
  srv.stdout.on('data', (chunk) => {
    if (chunk.toString().includes(String(PORT))) {
      clearTimeout(timer);
      resolve();
    }
  });
  srv.stderr.on('data', (d) => console.error('[SRV ERR]', d.toString()));
});

function connectClient() {
  return new Promise((resolve) => {
    const c = io(URL, { transports: ['websocket'] });
    c.on('connect', () => resolve(c));
  });
}

function emit(c, ev, payload = {}) {
  return new Promise((resolve) => c.emit(ev, payload, (res) => resolve(res || {})));
}

try {
  // 1) HTTP health & static frontend
  const health = await fetch(`${URL}/api/health`).then((r) => r.json());
  assert.equal(health.ok, true);
  const html = await fetch(URL).then((r) => r.text());
  assert.ok(html.includes('ŞİFRELEYİCİ'), 'Frontend HTML servis edilmeli');

  // 2) 4 oyuncu bağlansın
  const [cDeniz, cMert, cZeynep, cCan] = await Promise.all([
    connectClient(),
    connectClient(),
    connectClient(),
    connectClient(),
  ]);

  const states = { deniz: null, mert: null, zeynep: null, can: null };
  cDeniz.on('room_state', (s) => (states.deniz = s));
  cMert.on('room_state', (s) => (states.mert = s));
  cZeynep.on('room_state', (s) => (states.zeynep = s));
  cCan.on('room_state', (s) => (states.can = s));

  const created = await emit(cDeniz, 'create_room', { name: 'Deniz', avatar: '🦊' });
  assert.equal(created.ok, true);
  const code = created.roomCode;

  const jMert = await emit(cMert, 'join_room', { roomCode: code, name: 'Mert', avatar: '🦉' });
  const jZeynep = await emit(cZeynep, 'join_room', { roomCode: code, name: 'Zeynep', avatar: '🦁' });
  const jCan = await emit(cCan, 'join_room', { roomCode: code, name: 'Can', avatar: '🐼' });
  assert.ok(jMert.ok && jZeynep.ok && jCan.ok);

  // Takımları Deniz+Mert (white), Zeynep+Can (black) yap
  await emit(cDeniz, 'switch_team', { team: 'white' });
  await emit(cMert, 'switch_team', { team: 'white' });
  await emit(cZeynep, 'switch_team', { team: 'black' });
  await emit(cCan, 'switch_team', { team: 'black' });

  // Kum saati süresini 2 dakika (120 sn) olarak ayarla
  const updRes = await emit(cDeniz, 'update_lobby', { settings: { hourglassSeconds: 120, enableHourglass: true } });
  assert.equal(updRes.ok, true);

  const startRes = await emit(cDeniz, 'start_game');
  assert.equal(startRes.ok, true);
  await new Promise((r) => setTimeout(r, 120));

  assert.equal(states.deniz.settings.hourglassSeconds, 120);
  assert.equal(states.deniz.phase, 'writing_clues');
  assert.equal(states.deniz.game.keywords.black, null, 'Beyaz takım Siyah kelimelerini görmemeli');
  assert.equal(states.zeynep.game.keywords.white, null, 'Siyah takım Beyaz kelimelerini görmemeli');
  assert.ok(Array.isArray(states.deniz.game.currentRound.white.code), 'Deniz gizli kodu görmeli');
  assert.equal(states.mert.game.currentRound.white.code, null, 'Mert gizli kodu görmemeli');

  // İpuçları gönder -> 120 sn Kum saati başlasın
  const clueW = await emit(cDeniz, 'submit_clues', { clues: ['Serap', 'Kafein', 'Tuşlar'] });
  assert.equal(clueW.ok, true);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(states.zeynep.game.hourglass.active, true, 'Kum saati aktif olmalı');
  assert.equal(states.zeynep.game.hourglass.durationSeconds, 120, 'Kum saati 120 sn olmalı');

  // Kritik şifreleyici (Zeynep) oyundan çıksın -> oyun duraklatılmalı ve kum saati donmalı!
  await emit(cZeynep, 'leave_room');
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(states.deniz.pauseState.paused, true, 'Kritik şifreleyici çıkınca oyun duraklatılmalı');
  assert.equal(states.deniz.game.hourglass.paused, true, 'Duraklatıldığında kum saati donmalı');

  // Zeynep yeni bir sekmeden AYNI İSİMLE (join_room) oyuna geri girsin -> kaldığı yerden devam!
  const cZeynepNew = await connectClient();
  cZeynepNew.on('room_state', (s) => (states.zeynep = s));
  const rejoinZeynep = await emit(cZeynepNew, 'join_room', { roomCode: code, name: 'Zeynep', avatar: '🦁' });
  assert.equal(rejoinZeynep.ok, true);
  assert.equal(rejoinZeynep.rejoined, true);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(states.deniz.pauseState.paused, false, 'Zeynep dönünce oyun devam etmeli');
  assert.equal(states.deniz.game.hourglass.paused, false, 'Zeynep dönünce kum saati devam etmeli');

  const clueB = await emit(cZeynepNew, 'submit_clues', { clues: ['Gündüz', 'Yele', 'Liman'] });
  assert.equal(clueB.ok, true);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(states.mert.phase, 'guessing_white');

  // Şifreleyici takım sohbetine yazamamalı!
  const mutedChat = await emit(cDeniz, 'send_chat', { channel: 'team', text: 'Bence 1!' });
  assert.ok(mutedChat.error, 'Aktif şifreleyici takım sohbetine yazamamalı');

  // Mert doğru tahmin yapsın
  const whiteCode = states.deniz.game.currentRound.white.code;
  const gMert = await emit(cMert, 'submit_guess', { guess: whiteCode });
  assert.equal(gMert.ok, true);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(states.mert.phase, 'reveal_white');
  assert.equal(states.mert.game.sheets.white.rounds.length, 1);

  // Reconnect testi: Mert bağlantıyı kesip token ile geri bağlansın
  cMert.disconnect();
  const cMert2 = await connectClient();
  const recon = await emit(cMert2, 'reconnect_room', { roomCode: code, token: jMert.token });
  assert.equal(recon.ok, true);
  assert.equal(recon.state.phase, 'reveal_white');
  assert.equal(recon.state.me.name, 'Mert');

  console.log('✅ Canlı Socket.IO çok oyunculu E2E testi başarıyla geçti!');
  cDeniz.disconnect();
  cMert2.disconnect();
  cZeynep.disconnect();
  cZeynepNew.disconnect();
  cCan.disconnect();
} finally {
  srv.kill();
}
