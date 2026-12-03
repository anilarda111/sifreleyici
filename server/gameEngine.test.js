import assert from 'node:assert/strict';
import { KEYWORDS } from './keywords.js';
import {
  ALL_CODES,
  createRoom,
  addPlayer,
  startGame,
  submitClues,
  updateDraftClues,
  forceHourglassExpire,
  submitGuess,
  markReadyForNext,
  submitTiebreakerWords,
  getPauseState,
  buildClientState,
} from './gameEngine.js';

console.log(`Toplam benzersiz anahtar kelime: ${KEYWORDS.length}`);
assert.ok(KEYWORDS.length >= 440, `En az 440 kelime olmalı, şu an: ${KEYWORDS.length}`);
assert.equal(ALL_CODES.length, 24, 'Kod destesinde 24 permütasyon olmalı');

// 1) Standart 4 kişilik oyun testi + bilgi gizleme + 1. tur araya girme yasağı
{
  const { room, hostId: denizId } = createRoom('TEST', 'Deniz', '🦊');
  const { player: mert } = addPlayer(room, 'Mert', '🦉');
  const { player: zeynep } = addPlayer(room, 'Zeynep', '🦁');
  const { player: can } = addPlayer(room, 'Can', '🐼');

  // Takımları belirle
  room.players.find((p) => p.id === denizId).team = 'white';
  mert.team = 'white';
  zeynep.team = 'black';
  can.team = 'black';

  const started = startGame(room);
  assert.ok(started.ok);
  assert.equal(room.phase, 'writing_clues');
  assert.equal(room.game.roundNumber, 1);

  // Bilgi gizleme kontrolü: Beyaz takım Siyah'ın kelimelerini GÖRMEMELİ
  const denizState = buildClientState(room, denizId);
  const zeynepState = buildClientState(room, zeynep.id);
  assert.equal(denizState.game.keywords.white.length, 4);
  assert.equal(denizState.game.keywords.black, null);
  assert.equal(zeynepState.game.keywords.black.length, 4);
  assert.equal(zeynepState.game.keywords.white, null);

  // Gizli kod sadece şifreleyiciye görünmeli
  const mertState = buildClientState(room, mert.id);
  assert.ok(Array.isArray(denizState.game.currentRound.white.code));
  assert.equal(mertState.game.currentRound.white.code, null);
  assert.equal(zeynepState.game.currentRound.white.code, null);

  // Kendi gizli anahtar kelimesini ipucu olarak yazamama (Kural 5.10)
  const ownSecretWord = room.game.keywords.white[0];
  const badClue = submitClues(room, denizId, [ownSecretWord, 'Kafein', 'Tuşlar']);
  assert.ok(badClue.error, 'Kendi gizli kelimesini ipucu olarak vermesi engellenmeli');

  // Geçerli ipuçları -> Kum saati başlamalı
  const subWhite = submitClues(room, denizId, ['Serap', 'Kafein', 'Tuşlar']);
  assert.ok(subWhite.ok);
  assert.equal(subWhite.startHourglass, true);
  assert.equal(room.game.hourglass.targetTeam, 'black');

  // Siyah ipucu yazar -> guessing_white fazına geçmeli
  const subBlack = submitClues(room, zeynep.id, ['Gündüz', 'Yele', 'Liman']);
  assert.ok(subBlack.ok);
  assert.equal(room.phase, 'guessing_white');

  // 1. Turda Siyah araya giremez (Kural 7 Adım 5)
  const badInterceptR1 = submitGuess(room, zeynep.id, [1, 2, 3]);
  assert.ok(badInterceptR1.error);

  // Şifreleyici kendi takımının tahminini yapamaz (Kural 7 Adım 4)
  const badEncryptorGuess = submitGuess(room, denizId, room.game.currentRound.white.code);
  assert.ok(badEncryptorGuess.error);

  // Mert doğru tahmin yapar -> reveal_white fazına geçer
  const mertGuess = submitGuess(room, mert.id, room.game.currentRound.white.code);
  assert.ok(mertGuess.ok && mertGuess.resolved);
  assert.equal(room.phase, 'reveal_white');
  assert.equal(room.game.tokens.white.miscommunication, 0);
  assert.equal(room.game.tokens.black.intercept, 0);

  // Devam -> guessing_black
  markReadyForNext(room, denizId, { forceByHost: true });
  assert.equal(room.phase, 'guessing_black');

  // Can doğru tahmin yapar -> reveal_black
  const canGuess = submitGuess(room, can.id, room.game.currentRound.black.code);
  assert.ok(canGuess.ok && canGuess.resolved);
  assert.equal(room.phase, 'reveal_black');

  // 2. Tura geçiş
  markReadyForNext(room, denizId, { forceByHost: true });
  assert.equal(room.phase, 'writing_clues');
  assert.equal(room.game.roundNumber, 2);

  // Şifreleyici rotasyonu: 2. turda Mert ve Can şifreleyici olmalı
  assert.equal(room.game.currentRound.white.encryptorId, mert.id);
  assert.equal(room.game.currentRound.black.encryptorId, can.id);

  // Kural 5.9: Tekrar yasağı (1. turda kullanılan "Serap" tekrar kullanılamaz)
  const dupClue = submitClues(room, mert.id, ['serap', 'Boğaz', 'Brezilya']);
  assert.ok(dupClue.error, 'Aynı ipucu tekrar kullanılmamalı');

  // 2. Tur ipuçları + kum saati süre dolumu testi
  submitClues(room, mert.id, ['Boğaz', 'Kaktüs', 'Brezilya']);
  updateDraftClues(room, can.id, ['Kaptan', '', 'Afrika']);
  const expired = forceHourglassExpire(room);
  assert.equal(expired, true);
  assert.equal(room.phase, 'guessing_white');
  assert.equal(room.game.currentRound.black.clues[1], '(Süre doldu - boş)');

  // 2. Turda Siyah doğru ele geçirir, Beyaz yanlış bilir -> ikisi birden jeton alır!
  const whiteCodeR2 = room.game.currentRound.white.code;
  const wrongWhiteCode = [whiteCodeR2[1], whiteCodeR2[0], whiteCodeR2[2]];
  submitGuess(room, zeynep.id, whiteCodeR2); // Siyah araya girer
  submitGuess(room, denizId, wrongWhiteCode); // Beyaz yanlış bilir
  assert.equal(room.phase, 'reveal_white');
  assert.equal(room.game.tokens.black.intercept, 1);
  assert.equal(room.game.tokens.white.miscommunication, 1);
}

// 2) 3 Kişilik Özel Mod testi (Bölüm 9)
{
  const { room, hostId: p1 } = createRoom('TRIO', 'Ali', '🦊');
  const { player: p2 } = addPlayer(room, 'Veli', '🦉');
  const { player: p3 } = addPlayer(room, 'Ece', '🦁');
  room.mode = 'three_player';
  room.players.find((p) => p.id === p1).team = 'white';
  p2.team = 'white';
  p3.team = 'black';

  assert.ok(startGame(room).ok);
  assert.equal(room.game.maxRounds, 5);
  assert.equal(room.game.currentRound.black, null);

  // 1. turda takım yanlış bilirse Araya Giren 1 Ele Geçirme Jetonu kazanır!
  submitClues(room, p1, ['Elma', 'Armut', 'Kiraz']);
  assert.equal(room.phase, 'guessing_white');
  const code1 = room.game.currentRound.white.code;
  const wrong1 = [code1[2], code1[1], code1[0]];
  submitGuess(room, p2.id, wrong1);
  assert.equal(room.game.tokens.black.intercept, 1);
  assert.equal(room.game.tokens.white.miscommunication, 0);

  // 2. turda Araya Giren doğru bilirse 2. jetonu alıp oyunu kazanır!
  markReadyForNext(room, p1, { forceByHost: true });
  assert.equal(room.game.roundNumber, 2);
  submitClues(room, p2.id, ['Mavi', 'Yeşil', 'Sarı']);
  const code2 = room.game.currentRound.white.code;
  submitGuess(room, p3.id, code2);
  submitGuess(room, p1, code2);
  markReadyForNext(room, p1, { forceByHost: true });
  assert.equal(room.phase, 'game_over');
  assert.equal(room.game.result.winner, 'black');
}

// 3) Beraberlik Bozma (Kelime Tahmini) testi (Bölüm 8)
{
  const { room, hostId: w1 } = createRoom('TIE1', 'A1', '🦊');
  const { player: w2 } = addPlayer(room, 'A2', '🦉');
  const { player: b1 } = addPlayer(room, 'B1', '🦁');
  const { player: b2 } = addPlayer(room, 'B2', '🐼');
  room.players.find((p) => p.id === w1).team = 'white';
  w2.team = 'white';
  b1.team = 'black';
  b2.team = 'black';
  startGame(room);

  // İki takımı da 1'er ele geçirme jetonuna getirip 2. turda ikisini de 2. jetona ulaştıralım
  room.game.tokens.white.intercept = 1;
  room.game.tokens.black.intercept = 1;
  room.game.roundNumber = 2;

  submitClues(room, w1, ['C1', 'C2', 'C3']);
  submitClues(room, b1.id, ['D1', 'D2', 'D3']);

  // Siyah doğru ele geçirir (2. jeton)
  submitGuess(room, b2.id, room.game.currentRound.white.code);
  submitGuess(room, w2.id, room.game.currentRound.white.code);
  markReadyForNext(room, w1, { forceByHost: true });

  // Beyaz da doğru ele geçirir (2. jeton) -> puanlar eşit (2 vs 2) -> tiebreaker_words!
  submitGuess(room, w2.id, room.game.currentRound.black.code);
  submitGuess(room, b2.id, room.game.currentRound.black.code);
  markReadyForNext(room, w1, { forceByHost: true });

  assert.equal(room.phase, 'tiebreaker_words');

  // Beyaz 2 doğru kelime, Siyah 1 doğru kelime bilsin
  const blackWords = room.game.keywords.black;
  const whiteWords = room.game.keywords.white;
  submitTiebreakerWords(room, w1, [blackWords[0].toLocaleLowerCase('tr-TR'), blackWords[1], 'YANLIŞ', 'YANLIŞ']);
  submitTiebreakerWords(room, b1.id, [whiteWords[0], 'YANLIŞ', 'YANLIŞ', 'YANLIŞ']);

  assert.equal(room.phase, 'game_over');
  assert.equal(room.game.result.winner, 'white');
  assert.equal(room.game.result.tiebreakerUsed, 'words');
}

// 4) Kritik oyuncu duraklatma + aynı isimle oyuna geri dönüş testi
{
  const { room, hostId: w1 } = createRoom('PAUS', 'Ali', '🦊');
  const { player: w2 } = addPlayer(room, 'Bora', '🦉');
  const { player: w3 } = addPlayer(room, 'Cem', '🐸');
  const { player: b1 } = addPlayer(room, 'Defne', '🦁');
  const { player: b2 } = addPlayer(room, 'Ece', '🐼');

  room.players.find((p) => p.id === w1).team = 'white';
  w2.team = 'white';
  w3.team = 'white'; // Beyaz 3 kişi (1 şifreleyici + 2 şifre çözücü)
  b1.team = 'black';
  b2.team = 'black'; // Siyah 2 kişi (1 şifreleyici + 1 şifre çözücü)

  startGame(room);
  assert.equal(getPauseState(room).paused, false);

  // Şifreleyici (Ali) düşerse -> KRİTİK -> oyun duraklatılmalı!
  const pAli = room.players.find((p) => p.id === w1);
  pAli.connected = false;
  assert.equal(getPauseState(room).paused, true);

  // Aynı isimle (küçük harf / Türkçe duyarlı) oyuna geri katılma -> kaldığı yerden devam!
  const rejoinRes = addPlayer(room, 'ali', '🦊');
  assert.equal(rejoinRes.rejoined, true);
  assert.equal(rejoinRes.player.id, w1);
  assert.equal(getPauseState(room).paused, false);

  // İpuçlarını gönderip tahmin aşamasına geç
  submitClues(room, w1, ['Kış', 'Kar', 'Buz']);
  submitClues(room, b1.id, ['Yaz', 'Deniz', 'Kum']);
  assert.equal(room.phase, 'guessing_white');

  // Beyaz 3 kişilik takım: şifre çözücülerden biri (Cem) düşerse -> diğer çözücü (Bora) hâlâ bağlı -> DURMAMALI!
  w3.connected = false;
  assert.equal(getPauseState(room).paused, false);

  // İkinci çözücü (Bora) da düşerse -> hiç çözücü kalmadı -> DURMALI!
  w2.connected = false;
  assert.equal(getPauseState(room).paused, true);

  // Bora geri dönsün -> devam!
  addPlayer(room, 'Bora', '🦉');
  assert.equal(getPauseState(room).paused, false);

  // Beyaz çözsün -> Siyah'ın tahmin aşamasına geçelim
  submitGuess(room, w2.id, room.game.currentRound.white.code);
  markReadyForNext(room, w1, { forceByHost: true });
  assert.equal(room.phase, 'guessing_black');

  // Siyah 2 kişilik takım: tek şifre çözücü (Ece) düşerse -> KRİTİK -> DURMALI!
  b2.connected = false;
  assert.equal(getPauseState(room).paused, true);
  addPlayer(room, 'Ece', '🐼');
  assert.equal(getPauseState(room).paused, false);
}

console.log('✅ Tüm oyun motoru testleri başarıyla geçti!');
