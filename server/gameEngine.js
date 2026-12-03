import crypto from 'crypto';
import { KEYWORDS, normalizeTurkish } from './keywords.js';

export const AVATARS = [
  '🦊', '🐙', '🦉', '🦁', '🐼', '🐸', '🦄', '🐝',
  '🦋', '🦖', '🐧', '🐳', '🦩', '🐯', '🐨', '🦝',
];

export const ALL_CODES = (() => {
  const codes = [];
  for (let a = 1; a <= 4; a++) {
    for (let b = 1; b <= 4; b++) {
      if (b === a) continue;
      for (let c = 1; c <= 4; c++) {
        if (c === a || c === b) continue;
        codes.push([a, b, c]);
      }
    }
  }
  return codes; // 24 permütasyon
})();

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateRoomCode(existingCodes = new Set()) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export function generateId(prefix = 'p') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function arraysEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

export function isValidCodeGuess(guess) {
  if (!Array.isArray(guess) || guess.length !== 3) return false;
  const nums = guess.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 4)) return false;
  return new Set(nums).size === 3;
}

export function createRoom(roomCode, hostName, hostAvatar) {
  const hostId = generateId('usr');
  const hostToken = generateId('tok');

  const room = {
    code: roomCode,
    createdAt: Date.now(),
    hostId,
    phase: 'lobby', // lobby | writing_clues | guessing_white | reveal_white | guessing_black | reveal_black | tiebreaker_words | game_over
    mode: 'standard', // standard (4-8) | three_player (3)
    teamNames: {
      white: 'Beyaz Takım',
      black: 'Siyah Takım',
    },
    settings: {
      enableHourglass: true,
      hourglassSeconds: 30,
    },
    players: [
      {
        id: hostId,
        token: hostToken,
        name: hostName.trim().slice(0, 20),
        avatar: hostAvatar || AVATARS[0],
        team: 'white',
        connected: true,
        socketId: null,
      },
    ],
    usedWordsHistory: [], // Aynı odada yeni oyunlarda tekrar kelime gelmemesi için
    game: null,
    chat: {
      public: [],
      white: [],
      black: [],
    },
  };

  return { room, hostId, hostToken };
}

export function addPlayer(room, name, avatar) {
  const cleanName = name.trim().slice(0, 20);
  if (!cleanName) {
    return { error: 'Lütfen bir oyuncu adı girin.' };
  }

  // Oyun devam ederken ayrılan/bağlantısı kopan oyuncu aynı isimle kaldığı yerden geri katılabilir!
  if (room.phase !== 'lobby') {
    const existing = room.players.find(
      (p) => normalizeTurkish(p.name) === normalizeTurkish(cleanName)
    );
    if (!existing) {
      return {
        error:
          'Oyun devam ediyor! Sadece oyundan çıkan/düşen oyuncular aynı kullanıcı adıyla geri katılabilir.',
      };
    }
    if (existing.connected) {
      return { error: 'Bu isimdeki oyuncu şu an oyunda aktif olarak bağlı.' };
    }
    existing.connected = true;
    return { player: existing, rejoined: true };
  }

  if (room.players.length >= 8) {
    return { error: 'Oda dolu! En fazla 8 oyuncu katılabilir.' };
  }
  const duplicateName = room.players.some(
    (p) => normalizeTurkish(p.name) === normalizeTurkish(cleanName)
  );
  if (duplicateName) {
    return { error: 'Bu isimde bir oyuncu zaten odada var.' };
  }

  // Otomatik dengeli takım ataması
  const whiteCount = room.players.filter((p) => p.team === 'white').length;
  const blackCount = room.players.filter((p) => p.team === 'black').length;
  let assignedTeam = whiteCount <= blackCount ? 'white' : 'black';
  if (room.mode === 'three_player') {
    if (whiteCount < 2) assignedTeam = 'white';
    else if (blackCount < 1) assignedTeam = 'black';
    else assignedTeam = 'white';
  }

  const usedAvatars = new Set(room.players.map((p) => p.avatar));
  const defaultAvatar = AVATARS.find((a) => !usedAvatars.has(a)) || AVATARS[room.players.length % AVATARS.length];

  const player = {
    id: generateId('usr'),
    token: generateId('tok'),
    name: cleanName,
    avatar: avatar || defaultAvatar,
    team: assignedTeam,
    connected: true,
    socketId: null,
  };

  room.players.push(player);

  // Eğer 3 kişi varsa ve biri 3 kişilik moda geçmek isterse kolaylık olsun ama varsayılanı bozmayalım,
  // ancak 4+ kişi olunca otomatik standard moda geçsin.
  if (room.players.length >= 4 && room.mode === 'three_player') {
    room.mode = 'standard';
  }

  return { player };
}

export function validateStartGame(room) {
  const whitePlayers = room.players.filter((p) => p.team === 'white');
  const blackPlayers = room.players.filter((p) => p.team === 'black');
  const total = room.players.length;

  if (room.mode === 'three_player') {
    if (total !== 3) {
      return '3 Kişilik Özel Mod için odada tam 3 oyuncu olmalıdır.';
    }
    if (whitePlayers.length !== 2 || blackPlayers.length !== 1) {
      return '3 Kişilik Modda Beyaz Takımda 2 kişi, Araya Giren (Siyah) tarafında 1 kişi olmalıdır.';
    }
    return null;
  }

  // Standard mod (4-8 oyuncu)
  if (total < 4) {
    return 'Standart mod için en az 4 oyuncu gerekir (3 kişiyseniz 3 Kişilik Özel Modu seçebilirsiniz!).';
  }
  if (total > 8) {
    return 'En fazla 8 oyuncu ile oynanabilir.';
  }
  if (whitePlayers.length < 2 || blackPlayers.length < 2) {
    return 'Her takımda en az 2 oyuncu bulunmalıdır.';
  }
  return null;
}

function drawKeywords(room, count) {
  let pool = KEYWORDS.filter((w) => !room.usedWordsHistory.includes(w));
  if (pool.length < count) {
    room.usedWordsHistory = [];
    pool = [...KEYWORDS];
  }
  const chosen = shuffle(pool).slice(0, count);
  room.usedWordsHistory.push(...chosen);
  return chosen;
}

function drawCodeCard(deck) {
  const shuffled = shuffle(deck);
  return shuffled[0];
}

export function startGame(room) {
  const err = validateStartGame(room);
  if (err) return { error: err };

  const isThreePlayer = room.mode === 'three_player';
  const wordsNeeded = isThreePlayer ? 4 : 8;
  const drawn = drawKeywords(room, wordsNeeded);

  const whiteKeywords = drawn.slice(0, 4);
  const blackKeywords = isThreePlayer ? [] : drawn.slice(4, 8);

  const whiteOrder = room.players.filter((p) => p.team === 'white').map((p) => p.id);
  const blackOrder = room.players.filter((p) => p.team === 'black').map((p) => p.id);

  room.game = {
    mode: room.mode,
    maxRounds: isThreePlayer ? 5 : 8,
    roundNumber: 0,
    keywords: {
      white: whiteKeywords, // [word1, word2, word3, word4]
      black: blackKeywords,
    },
    encryptorOrder: {
      white: whiteOrder,
      black: blackOrder,
    },
    tokens: {
      white: { intercept: 0, miscommunication: 0 },
      black: { intercept: 0, miscommunication: 0 },
    },
    // Çift taraflı Not Kağıdı kayıtları
    sheets: {
      white: {
        rounds: [], // { round, encryptorId, clues: [c1,c2,c3], code: [a,b,c], ownGuess, opponentGuess, ownCorrect, interceptCorrect }
        keywordClues: { 1: [], 2: [], 3: [], 4: [] },
      },
      black: {
        rounds: [],
        keywordClues: { 1: [], 2: [], 3: [], 4: [] },
      },
    },
    // Takımların rakip kelimeler hakkında tuttuğu gizli tahmin notları (Not Kağıdı üstüne karalama!)
    teamNotes: {
      white: { 1: '', 2: '', 3: '', 4: '' }, // Beyaz takımın Siyah'ın kelimeleri için notları
      black: { 1: '', 2: '', 3: '', 4: '' }, // Siyah takımın (veya Araya Giren'in) Beyaz'ın kelimeleri için notları
    },
    usedClues: {
      white: [], // normalized clues
      black: [],
    },
    currentRound: null,
    hourglass: null,
    readyForNext: [], // playerIds who clicked "Devam Et" on reveal screens
    tiebreaker: null, // { guesses: { white: [4], black: [4] }, locked: { white: false, black: false }, results: null }
    result: null, // { winner: 'white' | 'black' | 'draw', reason, scores, tiebreakerResults }
  };

  beginNextRound(room);
  return { ok: true };
}

export function beginNextRound(room) {
  const g = room.game;
  g.roundNumber += 1;
  const idx = g.roundNumber - 1;
  const isThreePlayer = g.mode === 'three_player';

  const whiteEncryptorId = g.encryptorOrder.white[idx % g.encryptorOrder.white.length];
  const blackEncryptorId = isThreePlayer
    ? null
    : g.encryptorOrder.black[idx % g.encryptorOrder.black.length];

  // Kural 8: Kullanılan kod kartları her tur sonunda desteye geri konup karıştırılır
  const whiteCode = drawCodeCard(ALL_CODES);
  const blackCode = isThreePlayer ? null : drawCodeCard(ALL_CODES);

  g.currentRound = {
    roundNumber: g.roundNumber,
    white: {
      encryptorId: whiteEncryptorId,
      code: whiteCode,
      draftClues: ['', '', ''],
      clues: null,
      cluesSubmittedAt: null,
      ownDraft: [null, null, null],
      ownGuess: null,
      opponentDraft: [null, null, null],
      opponentGuess: null,
      resolved: false,
      outcome: null,
    },
    black: isThreePlayer
      ? null
      : {
          encryptorId: blackEncryptorId,
          code: blackCode,
          draftClues: ['', '', ''],
          clues: null,
          cluesSubmittedAt: null,
          ownDraft: [null, null, null],
          ownGuess: null,
          opponentDraft: [null, null, null],
          opponentGuess: null,
          resolved: false,
          outcome: null,
        },
  };

  g.hourglass = null;
  g.readyForNext = [];
  room.phase = 'writing_clues';
}

export function updateDraftClues(room, playerId, clues) {
  if (room.phase !== 'writing_clues' || !room.game) return;
  const cr = room.game.currentRound;
  if (!Array.isArray(clues) || clues.length !== 3) return;
  const sanitized = clues.map((c) => (typeof c === 'string' ? c.slice(0, 80) : ''));

  if (cr.white.encryptorId === playerId && !cr.white.clues) {
    cr.white.draftClues = sanitized;
  } else if (cr.black && cr.black.encryptorId === playerId && !cr.black.clues) {
    cr.black.draftClues = sanitized;
  }
}

export function submitClues(room, playerId, clues, { forceTimeout = false } = {}) {
  if (room.phase !== 'writing_clues' || !room.game) {
    return { error: 'Şu an ipucu yazma aşamasında değilsiniz.' };
  }
  const g = room.game;
  const cr = g.currentRound;

  let team = null;
  if (cr.white.encryptorId === playerId) team = 'white';
  else if (cr.black && cr.black.encryptorId === playerId) team = 'black';
  else return { error: 'Bu turda Şifreleyici siz değilsiniz.' };

  const side = cr[team];
  if (side.clues) {
    return { error: 'İpuçlarınızı zaten gönderdiniz.' };
  }

  if (!Array.isArray(clues) || clues.length !== 3) {
    return { error: 'Tam olarak 3 ipucu girmelisiniz.' };
  }

  const cleaned = clues.map((c) => (typeof c === 'string' ? c.trim().slice(0, 80) : ''));

  if (!forceTimeout) {
    for (let i = 0; i < 3; i++) {
      if (!cleaned[i]) {
        return { error: `${i + 1}. ipucu boş bırakılamaz.` };
      }
    }

    // Kural 5.9: Aynı oyunda aynı ipucu tekrar edilemez (aynı tur içi de dahil)
    const normalizedThisRound = cleaned.map(normalizeTurkish);
    if (new Set(normalizedThisRound).size !== 3) {
      return { error: 'Aynı tur içinde aynı ipucunu birden fazla kez kullanamazsınız.' };
    }
    for (let i = 0; i < 3; i++) {
      if (g.usedClues[team].includes(normalizedThisRound[i])) {
        return { error: `"${cleaned[i]}" ipucu bu oyunda daha önce kullanıldı! (Kural: Tekrar Yasağı)` };
      }
    }

    // Kural 5.10: Anahtar kelimelerin kendisi ipucu olarak kullanılamaz
    const secretNormalized = g.keywords[team].map(normalizeTurkish);
    for (let i = 0; i < 3; i++) {
      if (secretNormalized.includes(normalizedThisRound[i])) {
        return { error: `"${cleaned[i]}" kendi gizli Anahtar Kelimelerinizden biri! İpucu olarak kullanılamaz.` };
      }
    }
  } else {
    // Süre dolduğunda eksik ipuçları boş olarak işaretlenir (Kural 7 Adım 2)
    for (let i = 0; i < 3; i++) {
      if (!cleaned[i]) {
        cleaned[i] = '(Süre doldu - boş)';
      }
    }
  }

  side.clues = cleaned;
  side.draftClues = cleaned;
  side.cluesSubmittedAt = Date.now();
  cleaned.forEach((c) => {
    const norm = normalizeTurkish(c);
    if (norm && norm !== '(süre doldu - boş)') {
      g.usedClues[team].push(norm);
    }
  });

  // 3 Kişilik modda sadece Beyaz ipucu yazar -> doğrudan tahmin aşamasına geç
  if (g.mode === 'three_player') {
    g.hourglass = null;
    room.phase = 'guessing_white';
    return { ok: true, phaseChanged: true, startHourglass: false };
  }

  // Standart mod: Her iki şifreleyici de bitirdi mi?
  const otherTeam = team === 'white' ? 'black' : 'white';
  if (cr[otherTeam].clues) {
    g.hourglass = null;
    room.phase = 'guessing_white';
    return { ok: true, phaseChanged: true, clearHourglass: true };
  }

  // İlk şifreleyici bitirdi -> 30 saniyelik Kum Saatini başlat!
  if (room.settings.enableHourglass) {
    const duration = room.settings.hourglassSeconds || 30;
    g.hourglass = {
      active: true,
      startedBy: team,
      targetTeam: otherTeam,
      durationSeconds: duration,
      endsAt: Date.now() + duration * 1000,
    };
    return { ok: true, phaseChanged: false, startHourglass: true, targetTeam: otherTeam, duration };
  }

  return { ok: true, phaseChanged: false };
}

export function forceHourglassExpire(room) {
  if (room.phase !== 'writing_clues' || !room.game || !room.game.hourglass) return false;
  const targetTeam = room.game.hourglass.targetTeam;
  const side = room.game.currentRound[targetTeam];
  if (!side || side.clues) return false;
  submitClues(room, side.encryptorId, side.draftClues, { forceTimeout: true });
  return true;
}

function getActiveClueTeam(phase) {
  if (phase === 'guessing_white') return 'white';
  if (phase === 'guessing_black') return 'black';
  return null;
}

export function updateDraftGuess(room, playerId, guessDraft) {
  const clueTeam = getActiveClueTeam(room.phase);
  if (!clueTeam || !room.game) return { error: 'Tahmin aşamasında değilsiniz.' };

  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: 'Oyuncu bulunamadı.' };

  const cr = room.game.currentRound;
  const side = cr[clueTeam];
  if (!Array.isArray(guessDraft) || guessDraft.length !== 3) return { error: 'Geçersiz taslak.' };

  const cleanDraft = guessDraft.map((v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 4 ? n : null;
  });

  if (player.team === clueTeam) {
    // Kural 7 Adım 4: Şifreleyici tartışmaya ve tahmine katılamaz!
    if (side.encryptorId === playerId) {
      return { error: 'Şifreleyici kendi kodunun tahminine katılamaz!' };
    }
    if (side.ownGuess) return { error: 'Takımınız tahmini zaten kilitledi.' };
    side.ownDraft = cleanDraft;
    return { ok: true, scopeTeam: player.team };
  } else {
    // Rakip takım (Araya Girme)
    if (room.game.roundNumber === 1) {
      return { error: '1. turda araya girme denemesi yapılmaz.' };
    }
    if (side.opponentGuess) return { error: 'Takımınız araya girme tahminini zaten kilitledi.' };
    side.opponentDraft = cleanDraft;
    return { ok: true, scopeTeam: player.team };
  }
}

export function submitGuess(room, playerId, guess) {
  const clueTeam = getActiveClueTeam(room.phase);
  if (!clueTeam || !room.game) return { error: 'Şu an tahmin aşamasında değilsiniz.' };

  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: 'Oyuncu bulunamadı.' };

  if (!isValidCodeGuess(guess)) {
    return { error: '1 ile 4 arasında birbirinden farklı 3 rakam seçmelisiniz.' };
  }
  const normalizedGuess = guess.map(Number);

  const g = room.game;
  const cr = g.currentRound;
  const side = cr[clueTeam];
  const isRound1 = g.roundNumber === 1;

  if (player.team === clueTeam) {
    if (side.encryptorId === playerId) {
      return { error: 'Şifreleyici kendi takımının tahminini gönderemez!' };
    }
    if (side.ownGuess) {
      return { error: 'Takımınızın tahmini zaten kilitlendi.' };
    }
    side.ownGuess = normalizedGuess;
    side.ownDraft = normalizedGuess;
  } else {
    if (isRound1) {
      return { error: '1. turda rakip takım araya girme denemesi yapamaz.' };
    }
    if (side.opponentGuess) {
      return { error: 'Araya girme tahmininiz zaten kilitlendi.' };
    }
    side.opponentGuess = normalizedGuess;
    side.opponentDraft = normalizedGuess;
  }

  // Gerekli tüm tahminler tamamlandı mı?
  const ownDone = Boolean(side.ownGuess);
  const oppDone = isRound1 || Boolean(side.opponentGuess);

  if (ownDone && oppDone) {
    resolveClueSide(room, clueTeam);
    room.phase = clueTeam === 'white' ? 'reveal_white' : 'reveal_black';
    g.readyForNext = [];
    return { ok: true, resolved: true };
  }

  return { ok: true, resolved: false };
}

function resolveClueSide(room, clueTeam) {
  const g = room.game;
  const side = g.currentRound[clueTeam];
  const otherTeam = clueTeam === 'white' ? 'black' : 'white';
  const isRound1 = g.roundNumber === 1;

  const ownCorrect = arraysEqual(side.ownGuess, side.code);
  const interceptAttempted = !isRound1;
  const interceptCorrect = interceptAttempted && arraysEqual(side.opponentGuess, side.code);

  const tokensAwarded = [];

  if (g.mode === 'three_player') {
    // 3 Kişilik Özel Mod kuralları (Bölüm 9):
    // - Araya Giren doğru bilirse: +1 Ele Geçirme Jetonu
    // - Takım yanlış bilirse: İletişim Hatası yerine Araya Giren'e +1 Ele Geçirme Jetonu!
    if (interceptCorrect) {
      g.tokens.black.intercept += 1;
      tokensAwarded.push({ team: 'black', type: 'intercept', reason: 'Araya Giren kodu ele geçirdi!' });
    }
    if (!ownCorrect) {
      g.tokens.black.intercept += 1;
      tokensAwarded.push({ team: 'black', type: 'intercept', reason: 'Takım iletişim hatası yaptı -> Araya Giren jeton kazandı!' });
    }
  } else {
    // Standart Mod kuralları (Bölüm 7 Adım 7):
    if (interceptCorrect) {
      g.tokens[otherTeam].intercept += 1;
      tokensAwarded.push({ team: otherTeam, type: 'intercept', reason: 'Kodu başarıyla ele geçirdi!' });
    }
    if (!ownCorrect) {
      g.tokens[clueTeam].miscommunication += 1;
      tokensAwarded.push({ team: clueTeam, type: 'miscommunication', reason: 'Kendi şifresini yanlış tahmin etti!' });
    }
  }

  side.resolved = true;
  side.outcome = {
    ownCorrect,
    interceptAttempted,
    interceptCorrect,
    tokensAwarded,
  };

  // Not kağıdına kaydet (Bölüm 6)
  g.sheets[clueTeam].rounds.push({
    roundNumber: g.roundNumber,
    encryptorId: side.encryptorId,
    clues: [...side.clues],
    code: [...side.code],
    ownGuess: [...side.ownGuess],
    opponentGuess: side.opponentGuess ? [...side.opponentGuess] : null,
    ownCorrect,
    interceptAttempted,
    interceptCorrect,
  });

  // Alt kısımdaki 1, 2, 3, 4 anahtar kelime sütunlarına ipuçlarını aktar
  side.code.forEach((wordNum, idx) => {
    g.sheets[clueTeam].keywordClues[wordNum].push({
      roundNumber: g.roundNumber,
      clue: side.clues[idx],
    });
  });
}

export function markReadyForNext(room, playerId, { forceByHost = false } = {}) {
  if (room.phase !== 'reveal_white' && room.phase !== 'reveal_black') {
    return { error: 'Şu an sonuç inceleme ekranında değilsiniz.' };
  }
  const g = room.game;

  if (!g.readyForNext.includes(playerId)) {
    g.readyForNext.push(playerId);
  }

  // Host zorla geçebilir veya her takımdan en az 1 kişi hazır dediyse (ya da tüm bağlı oyuncular hazırsa) ilerle
  const connectedPlayers = room.players.filter((p) => p.connected);
  const allConnectedReady = connectedPlayers.length > 0 && connectedPlayers.every((p) => g.readyForNext.includes(p.id));
  const whiteReady = room.players.some((p) => p.team === 'white' && g.readyForNext.includes(p.id));
  const blackReady = room.players.some((p) => p.team === 'black' && g.readyForNext.includes(p.id));

  const canAdvance = (forceByHost && playerId === room.hostId) || allConnectedReady || (whiteReady && blackReady);

  if (!canAdvance) {
    return { ok: true, advanced: false };
  }

  if (room.phase === 'reveal_white') {
    if (g.mode === 'three_player') {
      evaluateEndOfRound(room);
    } else {
      room.phase = 'guessing_black';
      g.readyForNext = [];
    }
    return { ok: true, advanced: true };
  }

  if (room.phase === 'reveal_black') {
    evaluateEndOfRound(room);
    return { ok: true, advanced: true };
  }

  return { ok: true, advanced: false };
}

export function evaluateEndOfRound(room) {
  const g = room.game;
  const w = g.tokens.white;
  const b = g.tokens.black;

  // 3 Kişilik Özel Mod oyun sonu kontrolü (Bölüm 9)
  if (g.mode === 'three_player') {
    if (b.intercept >= 2) {
      g.result = {
        winner: 'black',
        reason: `Araya Giren ${g.roundNumber}. turda ${b.intercept} Ele Geçirme Jetonuna ulaşarak oyunu kazandı!`,
        scores: { white: 0, black: b.intercept },
      };
      room.phase = 'game_over';
      return;
    }
    if (g.roundNumber >= g.maxRounds) {
      g.result = {
        winner: 'white',
        reason: `5 tur tamamlandı ve Araya Giren 2 jetona ulaşamadı. ${room.teamNames.white} kazandı!`,
        scores: { white: 1, black: b.intercept },
      };
      room.phase = 'game_over';
      return;
    }
    beginNextRound(room);
    return;
  }

  // Standart Mod oyun sonu kontrolü (Bölüm 8)
  const whiteWon = w.intercept >= 2;
  const blackWon = b.intercept >= 2;
  const whiteLost = w.miscommunication >= 2;
  const blackLost = b.miscommunication >= 2;
  const maxRoundsReached = g.roundNumber >= g.maxRounds;

  const gameShouldEnd = whiteWon || blackWon || whiteLost || blackLost || maxRoundsReached;

  if (!gameShouldEnd) {
    beginNextRound(room);
    return;
  }

  // Beraberlik bozma durumları kontrolü (Bölüm 8):
  // - Bir takım aynı anda hem 2 Ele Geçirme hem 2 İletişim Hatası aldıysa
  // - Her iki takım da 2 Ele Geçirme aldıysa
  // - Her iki takım da 2 İletişim Hatası aldıysa
  // - 8. turun sonunda kimse kazanıp kaybetmediyse
  const whiteBoth = whiteWon && whiteLost;
  const blackBoth = blackWon && blackLost;
  const bothWon = whiteWon && blackWon;
  const bothLost = whiteLost && blackLost;
  const noClearOutcome = !whiteWon && !blackWon && !whiteLost && !blackLost && maxRoundsReached;

  const needsTiebreaker = whiteBoth || blackBoth || bothWon || bothLost || noClearOutcome;

  const whiteScore = w.intercept - w.miscommunication;
  const blackScore = b.intercept - b.miscommunication;

  if (!needsTiebreaker) {
    if (whiteWon || blackLost) {
      g.result = {
        winner: 'white',
        reason: whiteWon
          ? `${room.teamNames.white} 2 Ele Geçirme Jetonu toplayarak şifreyi kırdı ve kazandı!`
          : `${room.teamNames.black} 2 İletişim Hatası Jetonu aldığı için ${room.teamNames.white} kazandı!`,
        scores: { white: whiteScore, black: blackScore },
      };
      room.phase = 'game_over';
      return;
    }
    if (blackWon || whiteLost) {
      g.result = {
        winner: 'black',
        reason: blackWon
          ? `${room.teamNames.black} 2 Ele Geçirme Jetonu toplayarak şifreyi kırdı ve kazandı!`
          : `${room.teamNames.white} 2 İletişim Hatası Jetonu aldığı için ${room.teamNames.black} kazandı!`,
        scores: { white: whiteScore, black: blackScore },
      };
      room.phase = 'game_over';
      return;
    }
  }

  // Beraberlik Bozma Adım 1: Puan Hesabı (+1 Ele Geçirme, -1 İletişim Hatası)
  if (whiteScore !== blackScore) {
    const winner = whiteScore > blackScore ? 'white' : 'black';
    const winnerName = room.teamNames[winner];
    g.result = {
      winner,
      reason: `Beraberlik Bozma (Puan Hesabı): ${winnerName} daha yüksek puanla (${whiteScore} vs ${blackScore}) kazandı!`,
      scores: { white: whiteScore, black: blackScore },
      tiebreakerUsed: 'score',
    };
    room.phase = 'game_over';
    return;
  }

  // Beraberlik Bozma Adım 2: Kelime Tahmini!
  g.tiebreaker = {
    scores: { white: whiteScore, black: blackScore },
    drafts: {
      white: ['', '', '', ''], // Beyaz'ın Siyah kelimeleri tahmini
      black: ['', '', '', ''], // Siyah'ın Beyaz kelimeleri tahmini
    },
    guesses: {
      white: null,
      black: null,
    },
    results: null,
  };
  room.phase = 'tiebreaker_words';
}

export function updateTiebreakerDraft(room, playerId, words) {
  if (room.phase !== 'tiebreaker_words' || !room.game?.tiebreaker) return { error: 'Beraberlik bozma aşamasında değilsiniz.' };
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: 'Oyuncu bulunamadı.' };
  if (room.game.tiebreaker.guesses[player.team]) return { error: 'Tahmininiz zaten kilitlendi.' };
  if (!Array.isArray(words) || words.length !== 4) return { error: '4 kelime alanı gereklidir.' };

  room.game.tiebreaker.drafts[player.team] = words.map((w) => (typeof w === 'string' ? w.slice(0, 40) : ''));
  return { ok: true, team: player.team };
}

export function submitTiebreakerWords(room, playerId, words) {
  if (room.phase !== 'tiebreaker_words' || !room.game?.tiebreaker) {
    return { error: 'Beraberlik bozma aşamasında değilsiniz.' };
  }
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: 'Oyuncu bulunamadı.' };

  const tb = room.game.tiebreaker;
  if (tb.guesses[player.team]) {
    return { error: 'Takımınız kelime tahminlerini zaten gönderdi.' };
  }
  if (!Array.isArray(words) || words.length !== 4) {
    return { error: 'Rakibin 4 kelimesi için tahmin girmelisiniz.' };
  }

  const cleaned = words.map((w) => (typeof w === 'string' ? w.trim().slice(0, 40) : ''));
  tb.guesses[player.team] = cleaned;
  tb.drafts[player.team] = cleaned;

  if (tb.guesses.white && tb.guesses.black) {
    // İki takım da gönderdi -> Skorla!
    const whiteMatches = tb.guesses.white.map(
      (guess, idx) => normalizeTurkish(guess) === normalizeTurkish(room.game.keywords.black[idx])
    );
    const blackMatches = tb.guesses.black.map(
      (guess, idx) => normalizeTurkish(guess) === normalizeTurkish(room.game.keywords.white[idx])
    );

    const whiteCorrectCount = whiteMatches.filter(Boolean).length;
    const blackCorrectCount = blackMatches.filter(Boolean).length;

    tb.results = {
      white: { guesses: tb.guesses.white, matches: whiteMatches, count: whiteCorrectCount },
      black: { guesses: tb.guesses.black, matches: blackMatches, count: blackCorrectCount },
    };

    let winner = 'draw';
    let reason = `Beraberlik Bozma (Kelime Tahmini): İki takım da ${whiteCorrectCount} doğru kelime bildi. Ortak Zafer!`;

    if (whiteCorrectCount > blackCorrectCount) {
      winner = 'white';
      reason = `Beraberlik Bozma (Kelime Tahmini): ${room.teamNames.white} rakibin ${whiteCorrectCount} kelimesini doğru bilerek (${whiteCorrectCount} - ${blackCorrectCount}) kazandı!`;
    } else if (blackCorrectCount > whiteCorrectCount) {
      winner = 'black';
      reason = `Beraberlik Bozma (Kelime Tahmini): ${room.teamNames.black} rakibin ${blackCorrectCount} kelimesini doğru bilerek (${blackCorrectCount} - ${whiteCorrectCount}) kazandı!`;
    }

    room.game.result = {
      winner,
      reason,
      scores: tb.scores,
      tiebreakerUsed: 'words',
      tiebreakerResults: tb.results,
    };
    room.phase = 'game_over';
    return { ok: true, finished: true };
  }

  return { ok: true, finished: false };
}

export function updateTeamNote(room, playerId, slot, text) {
  if (!room.game) return { error: 'Oyun başlamadı.' };
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: 'Oyuncu bulunamadı.' };
  const slotNum = Number(slot);
  if (![1, 2, 3, 4].includes(slotNum)) return { error: 'Geçersiz kelime yuvası.' };
  room.game.teamNotes[player.team][slotNum] = typeof text === 'string' ? text.slice(0, 60) : '';
  return { ok: true, team: player.team };
}

export function getPauseState(room) {
  if (!room.game || room.phase === 'lobby' || room.phase === 'game_over') {
    return { paused: false, reasons: [] };
  }

  const g = room.game;
  const cr = g.currentRound;
  const reasons = [];
  const seenIds = new Set();

  const addReason = (player, roleLabel) => {
    if (!player || seenIds.has(player.id)) return;
    seenIds.add(player.id);
    reasons.push({
      playerId: player.id,
      name: player.name,
      avatar: player.avatar,
      team: player.team,
      teamName: room.teamNames[player.team],
      roleLabel,
    });
  };

  if (room.phase === 'writing_clues' && cr) {
    if (!cr.white.clues) {
      const enc = room.players.find((p) => p.id === cr.white.encryptorId);
      if (enc && !enc.connected) {
        addReason(enc, `${room.teamNames.white} Şifreleyicisi`);
      }
    }
    if (cr.black && !cr.black.clues) {
      const enc = room.players.find((p) => p.id === cr.black.encryptorId);
      if (enc && !enc.connected) {
        addReason(enc, `${room.teamNames.black} Şifreleyicisi`);
      }
    }
  } else if (room.phase === 'guessing_white' || room.phase === 'guessing_black') {
    const clueTeam = room.phase === 'guessing_white' ? 'white' : 'black';
    const oppTeam = clueTeam === 'white' ? 'black' : 'white';
    const side = cr?.[clueTeam];

    if (side) {
      // Kendi takımının şifre çözücüleri (Şifreleyici hariç)
      if (!side.ownGuess) {
        const guessers = room.players.filter(
          (p) => p.team === clueTeam && p.id !== side.encryptorId
        );
        const anyConnectedGuesser = guessers.some((p) => p.connected);
        if (!anyConnectedGuesser) {
          guessers.forEach((p) => addReason(p, `${room.teamNames[clueTeam]} Şifre Çözücüsü`));
        }
      }

      // Rakip takım araya girme (2. tur ve sonrası)
      if (g.roundNumber >= 2 && !side.opponentGuess) {
        const oppPlayers = room.players.filter((p) => p.team === oppTeam);
        const anyConnectedOpp = oppPlayers.some((p) => p.connected);
        if (!anyConnectedOpp) {
          oppPlayers.forEach((p) =>
            addReason(
              p,
              g.mode === 'three_player' ? 'Araya Giren' : `${room.teamNames[oppTeam]} (Araya Girme)`
            )
          );
        }
      }
    }
  } else if (room.phase === 'reveal_white' || room.phase === 'reveal_black') {
    const whitePlayers = room.players.filter((p) => p.team === 'white');
    const blackPlayers = room.players.filter((p) => p.team === 'black');
    if (whitePlayers.length > 0 && whitePlayers.every((p) => !p.connected)) {
      whitePlayers.forEach((p) => addReason(p, `${room.teamNames.white} oyuncusu`));
    }
    if (blackPlayers.length > 0 && blackPlayers.every((p) => !p.connected)) {
      blackPlayers.forEach((p) => addReason(p, `${room.teamNames.black} oyuncusu`));
    }
  } else if (room.phase === 'tiebreaker_words' && g.tiebreaker) {
    if (!g.tiebreaker.guesses.white) {
      const whitePlayers = room.players.filter((p) => p.team === 'white');
      if (whitePlayers.every((p) => !p.connected)) {
        whitePlayers.forEach((p) => addReason(p, `${room.teamNames.white} (Beraberlik Bozma)`));
      }
    }
    if (!g.tiebreaker.guesses.black) {
      const blackPlayers = room.players.filter((p) => p.team === 'black');
      if (blackPlayers.every((p) => !p.connected)) {
        blackPlayers.forEach((p) => addReason(p, `${room.teamNames.black} (Beraberlik Bozma)`));
      }
    }
  }

  return {
    paused: reasons.length > 0,
    reasons,
  };
}

/**
 * Her oyuncuya sadece görmeye yetkisi olduğu bilgileri gönderir (Strict Server-Side Information Hiding!).
 * Rakibin gizli anahtar kelimeleri ve şifreleyicinin gizli kodu ASLA yetkisiz istemciye gönderilmez.
 */
export function buildClientState(room, viewerPlayerId) {
  const viewer = room.players.find((p) => p.id === viewerPlayerId) || null;
  const viewerTeam = viewer ? viewer.team : null;
  const isGameOver = room.phase === 'game_over';

  const safePlayers = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    team: p.team,
    connected: p.connected,
    isHost: p.id === room.hostId,
  }));

  let safeGame = null;

  if (room.game) {
    const g = room.game;
    const cr = g.currentRound;

    const sanitizeRoundSide = (teamKey, side) => {
      if (!side) return null;
      const isEncryptor = viewerPlayerId === side.encryptorId;
      const isRevealed =
        side.resolved ||
        isGameOver ||
        (teamKey === 'white' && room.phase === 'reveal_white') ||
        (teamKey === 'black' && room.phase === 'reveal_black');

      const cluesVisible =
        isEncryptor ||
        isRevealed ||
        (teamKey === 'white' && ['guessing_white', 'reveal_white', 'guessing_black', 'reveal_black'].includes(room.phase)) ||
        (teamKey === 'black' && ['guessing_black', 'reveal_black'].includes(room.phase));

      const isOwnTeam = viewerTeam === teamKey;
      const isOppTeam = viewerTeam && viewerTeam !== teamKey;

      return {
        encryptorId: side.encryptorId,
        cluesSubmitted: Boolean(side.clues),
        // Gizli kod SADECE Şifreleyiciye veya kod açıldığında herkese görünür!
        code: isEncryptor || isRevealed ? side.code : null,
        clues: cluesVisible ? side.clues : null,
        draftClues: isEncryptor ? side.draftClues : null,
        // Taslak tahminler sadece o takımın kendi oyuncularına görünür
        ownDraft: isOwnTeam && !isEncryptor ? side.ownDraft : null,
        ownGuessSubmitted: Boolean(side.ownGuess),
        ownGuess: isOwnTeam || isRevealed ? side.ownGuess : null,
        opponentDraft: isOppTeam ? side.opponentDraft : null,
        opponentGuessSubmitted: Boolean(side.opponentGuess),
        opponentGuess: isOppTeam || isRevealed ? side.opponentGuess : null,
        resolved: side.resolved,
        outcome: isRevealed ? side.outcome : null,
      };
    };

    safeGame = {
      mode: g.mode,
      maxRounds: g.maxRounds,
      roundNumber: g.roundNumber,
      tokens: g.tokens,
      // Gizli Anahtar Kelimeler SADECE kendi takımına (veya oyun bittiğinde herkese) gönderilir!
      keywords: {
        white: isGameOver || viewerTeam === 'white' ? g.keywords.white : null,
        black: isGameOver || viewerTeam === 'black' ? g.keywords.black : null,
      },
      sheets: g.sheets,
      teamNotes: viewerTeam ? g.teamNotes[viewerTeam] : { 1: '', 2: '', 3: '', 4: '' },
      usedCluesCount: {
        white: g.usedClues.white.length,
        black: g.usedClues.black.length,
      },
      currentRound: cr
        ? {
            roundNumber: cr.roundNumber,
            white: sanitizeRoundSide('white', cr.white),
            black: sanitizeRoundSide('black', cr.black),
          }
        : null,
      hourglass: g.hourglass,
      readyForNext: g.readyForNext,
      tiebreaker: g.tiebreaker
        ? {
            scores: g.tiebreaker.scores,
            myDraft: viewerTeam ? g.tiebreaker.drafts[viewerTeam] : null,
            submitted: {
              white: Boolean(g.tiebreaker.guesses.white),
              black: Boolean(g.tiebreaker.guesses.black),
            },
            results: isGameOver ? g.tiebreaker.results : null,
          }
        : null,
      result: g.result,
    };
  }

  // Sohbet: Genel sohbet + sadece kendi takımının gizli sohbeti!
  const visibleChat = {
    public: room.chat.public.slice(-60),
    team: viewerTeam ? room.chat[viewerTeam].slice(-60) : [],
  };

  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    mode: room.mode,
    teamNames: room.teamNames,
    settings: room.settings,
    pauseState: getPauseState(room),
    players: safePlayers,
    me: viewer
      ? {
          id: viewer.id,
          name: viewer.name,
          avatar: viewer.avatar,
          team: viewer.team,
          isHost: viewer.id === room.hostId,
        }
      : null,
    game: safeGame,
    chat: visibleChat,
  };
}
