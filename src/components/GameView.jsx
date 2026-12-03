import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Timer,
  Send,
  Lock,
  CheckCircle2,
  XCircle,
  Trophy,
  RotateCcw,
  Home,
  Sparkles,
  AlertTriangle,
  Eye,
  EyeOff,
  ArrowRight,
} from 'lucide-react';
import SecretScreen from './SecretScreen.jsx';
import NoteSheet from './NoteSheet.jsx';
import ChatPanel from './ChatPanel.jsx';

function formatCountdown(totalSecs) {
  if (totalSecs >= 60) {
    const mins = Math.floor(totalSecs / 60);
    const rem = totalSecs % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  }
  return `${totalSecs} sn`;
}

function HourglassWidget({ hourglass, teamNames }) {
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!hourglass?.active) return;
    if (hourglass.paused) {
      setRemainingMs(Math.max(0, hourglass.pausedRemainingMs || 0));
      return;
    }
    const tick = () => {
      setRemainingMs(Math.max(0, hourglass.endsAt - Date.now()));
    };
    tick();
    const id = setInterval(tick, 150);
    return () => clearInterval(id);
  }, [hourglass]);

  if (!hourglass?.active) return null;

  const secs = Math.ceil(remainingMs / 1000);
  const pct = Math.max(0, Math.min(100, (remainingMs / (hourglass.durationSeconds * 1000)) * 100));
  const urgent = !hourglass.paused && secs <= 10;

  return (
    <div className={`hourglass-banner ${urgent ? 'urgent' : ''}`}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
          <Timer size={20} color={urgent ? '#ff4757' : '#ff922b'} />
          <span>
            {hourglass.paused
              ? `⏸️ KUM SAATİ DURAKLATILDI (${teamNames[hourglass.targetTeam]})`
              : `⏳ KUM SAATİ! ${teamNames[hourglass.targetTeam]} Şifreleyicisi için son süre:`}
          </span>
        </div>
        <span className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 800 }}>
          {formatCountdown(secs)}
        </span>
      </div>
      <div className="hourglass-bar-track">
        <div className="hourglass-bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function TokenMeter({ label, count, max = 2, type }) {
  return (
    <div className="token-group" title={label}>
      <span style={{ opacity: 0.85 }}>{type === 'intercept' ? '⚪' : '⚫'}</span>
      {[0, 1].map((idx) => {
        const filled = idx < count;
        const cls =
          type === 'intercept'
            ? filled
              ? 'intercept-filled'
              : 'intercept-empty'
            : filled
              ? 'miscom-filled'
              : 'miscom-empty';
        return (
          <span key={idx} className={`token-dot ${cls}`}>
            {filled ? (type === 'intercept' ? '✓' : '!') : ''}
          </span>
        );
      })}
    </div>
  );
}

export default function GameView({
  state,
  onDraftClues,
  onSubmitClues,
  onDraftGuess,
  onSubmitGuess,
  onReadyNext,
  onDraftTiebreaker,
  onSubmitTiebreaker,
  onSendChat,
  onPlayAgain,
}) {
  const g = state.game;
  const cr = g.currentRound;
  const myId = state.me?.id;
  const myTeam = state.me?.team;
  const isHost = state.me?.isHost;
  const isThreePlayer = g.mode === 'three_player';
  const isPaused = Boolean(state.pauseState?.paused);
  const pauseReasons = state.pauseState?.reasons || [];

  const getPlayer = (id) => state.players.find((p) => p.id === id);

  // Şifreleyici ipucu formu state'i
  const [clueInputs, setClueInputs] = useState(['', '', '']);
  const [showSecretCode, setShowSecretCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const draftTimerRef = useRef(null);

  // Tahmin seçici state'i
  const [guessSlots, setGuessSlots] = useState([null, null, null]);

  // Beraberlik bozma kelime tahmin state'i
  const [tbWords, setTbWords] = useState(['', '', '', '']);

  // Yeni tur veya yeni aşama başladığında gizli kodu otomatik gizle ve ipucu kutularını sıfırla
  useEffect(() => {
    setShowSecretCode(false);
    if (state.phase === 'writing_clues') {
      const mySide =
        cr?.white?.encryptorId === myId
          ? cr.white
          : cr?.black?.encryptorId === myId
            ? cr.black
            : null;
      setClueInputs(mySide?.draftClues ? [...mySide.draftClues] : ['', '', '']);
    }
  }, [state.phase, g.roundNumber]);

  // Tahmin aşamasına geçildiğinde veya takım arkadaşından draft geldiğinde senkronize et
  const activeClueTeam =
    state.phase === 'guessing_white' ? 'white' : state.phase === 'guessing_black' ? 'black' : null;
  const activeSide = activeClueTeam ? cr?.[activeClueTeam] : null;
  const isDefending = activeClueTeam && myTeam === activeClueTeam;

  useEffect(() => {
    if (!activeSide) return;
    const synced = isDefending ? activeSide.ownDraft : activeSide.opponentDraft;
    if (Array.isArray(synced)) {
      setGuessSlots([...synced]);
    }
  }, [
    state.phase,
    JSON.stringify(activeSide?.ownDraft),
    JSON.stringify(activeSide?.opponentDraft),
  ]);

  // Beraberlik bozmaya girildiğinde taslak varsa senkronize et
  useEffect(() => {
    if (state.phase === 'tiebreaker_words' && g.tiebreaker) {
      const myDraft = g.tiebreaker.myDraft;
      if (Array.isArray(myDraft)) {
        setTbWords([...myDraft]);
      }
    }
  }, [state.phase, JSON.stringify(g.tiebreaker?.myDraft)]);

  // Oyun bitince konfeti patlat!
  useEffect(() => {
    if (state.phase === 'game_over') {
      const fire = (particleRatio, opts) => {
        confetti({
          origin: { y: 0.6 },
          particleCount: Math.floor(140 * particleRatio),
          ...opts,
        });
      };
      fire(0.35, { spread: 70, startVelocity: 45 });
      setTimeout(() => fire(0.35, { spread: 100, startVelocity: 35 }), 350);
    }
  }, [state.phase]);

  // Şifreleyici olup olmadığımızı kontrol et
  const amWhiteEnc = cr?.white?.encryptorId === myId;
  const amBlackEnc = cr?.black?.encryptorId === myId;
  const amEncThisRound = amWhiteEnc || amBlackEnc;
  const myEncSide = amWhiteEnc ? cr.white : amBlackEnc ? cr.black : null;

  const highlightSlots =
    state.phase === 'writing_clues' && showSecretCode && myEncSide?.code ? myEncSide.code : [];

  const handleClueChange = (idx, val) => {
    const next = [...clueInputs];
    next[idx] = val;
    setClueInputs(next);
    clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      onDraftClues(next);
    }, 200);
  };

  const handleClueSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await onSubmitClues(clueInputs);
    setSubmitting(false);
  };

  const handlePickDigit = (clueIndex, digit) => {
    const next = [...guessSlots];
    // Aynı rakam başka satırda seçiliyse oradan kaldır
    for (let i = 0; i < 3; i++) {
      if (i !== clueIndex && next[i] === digit) {
        next[i] = null;
      }
    }
    next[clueIndex] = next[clueIndex] === digit ? null : digit;
    setGuessSlots(next);
    onDraftGuess(next);
  };

  const handleLockGuess = async () => {
    setSubmitting(true);
    await onSubmitGuess(guessSlots);
    setSubmitting(false);
  };

  const handleTbWordChange = (idx, val) => {
    const next = [...tbWords];
    next[idx] = val;
    setTbWords(next);
    onDraftTiebreaker(next);
  };

  const handleLockTiebreaker = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await onSubmitTiebreaker(tbWords);
    setSubmitting(false);
  };

  // Reveal yardımcı verileri
  const revealTeam =
    state.phase === 'reveal_white' ? 'white' : state.phase === 'reveal_black' ? 'black' : null;
  const revealSide = revealTeam ? cr?.[revealTeam] : null;
  const amReady = g.readyForNext?.includes(myId);

  return (
    <div className="game-shell">
      {/* Üst Skor & Jeton Şeridi */}
      <div className="scoreboard-strip">
        {/* Beyaz Takım Skoru */}
        <div className="score-team-card score-team-white">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>⚪</span>
              <strong className="font-display" style={{ fontSize: '1.05rem' }}>
                {state.teamNames.white}
              </strong>
              {myTeam === 'white' && <span className="badge badge-mint">Senin Takımın</span>}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--ink-soft)', marginTop: 2 }}>
              {state.players
                .filter((p) => p.team === 'white')
                .map(
                  (p) =>
                    `${p.avatar} ${p.name}${cr?.white?.encryptorId === p.id ? ' (🔐)' : ''}${!p.connected ? ' 🔴' : ''}`
                )
                .join(' · ')}
            </div>
          </div>

          <div className="token-row">
            {!isThreePlayer && (
              <>
                <TokenMeter label="Ele Geçirme Jetonları (2 = Kazanır)" count={g.tokens.white.intercept} type="intercept" />
                <TokenMeter label="İletişim Hatası Jetonları (2 = Kaybeder)" count={g.tokens.white.miscommunication} type="miscom" />
              </>
            )}
            {isThreePlayer && (
              <span className="badge badge-white">5 Tur Dayan!</span>
            )}
          </div>
        </div>

        {/* Merkez Tur Rozeti */}
        <div className="round-pill-center">
          <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {state.phase === 'game_over' ? 'OYUN BİTTİ' : 'TUR'}
          </div>
          <div className="font-mono" style={{ fontSize: '1.35rem', fontWeight: 800, lineHeight: 1.1 }}>
            {g.roundNumber} / {g.maxRounds}
          </div>
        </div>

        {/* Siyah Takım / Araya Giren Skoru */}
        <div className="score-team-card score-team-black">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>{isThreePlayer ? '🕵️' : '⚫'}</span>
              <strong className="font-display" style={{ fontSize: '1.05rem' }}>
                {state.teamNames.black}
              </strong>
              {myTeam === 'black' && (
                <span className="badge badge-mint" style={{ color: 'var(--ink)' }}>
                  {isThreePlayer ? 'Sensin!' : 'Senin Takımın'}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.76rem', opacity: 0.8, marginTop: 2 }}>
              {state.players
                .filter((p) => p.team === 'black')
                .map(
                  (p) =>
                    `${p.avatar} ${p.name}${cr?.black?.encryptorId === p.id ? ' (🔐)' : ''}${!p.connected ? ' 🔴' : ''}`
                )
                .join(' · ')}
            </div>
          </div>

          <div className="token-row">
            <TokenMeter label="Ele Geçirme Jetonları (2 = Kazanır)" count={g.tokens.black.intercept} type="intercept" />
            {!isThreePlayer && (
              <TokenMeter label="İletişim Hatası Jetonları (2 = Kaybeder)" count={g.tokens.black.miscommunication} type="miscom" />
            )}
          </div>
        </div>
      </div>

      {/* Kritik Oyuncu Ayrıldığında Otomatik Duraklatma Bandı */}
      {isPaused && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            background: 'linear-gradient(120deg, #ffe3e6 0%, #fff3bf 100%)',
            borderColor: '#ff4757',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.22rem', color: '#be123c' }}>
                ⏸️ OYUN DURAKLATILDI — KRİTİK OYUNCU BEKLENİYOR
              </h3>
              <p style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: 4 }}>
                {pauseReasons.map((r) => `${r.avatar} ${r.name} (${r.roleLabel})`).join(' · ')} oyundan ayrıldı.
              </p>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-soft)', marginTop: 2 }}>
                Aynı oda kodu (<span className="font-mono" style={{ fontWeight: 800 }}>{state.code}</span>) ve{' '}
                <strong>aynı oyuncu adıyla</strong> geri katıldığında oyun kaldığı yerden otomatik devam edecek!
              </p>
            </div>
            <span className="badge badge-pink" style={{ fontSize: '0.85rem', padding: '6px 12px' }}>
              ⏳ Geri dönüş bekleniyor...
            </span>
          </div>
        </div>
      )}

      {/* Ana İki Sütunlu Oyun Masası */}
      <div className="game-main-grid">
        {/* SOL SÜTUN: Gizli Ekran + Aktif Tur Aşaması */}
        <div className="game-left-col">
          {/* Takımın 4 Gizli Anahtar Kelimesi */}
          <SecretScreen state={state} highlightSlots={highlightSlots} />

          {/* ====== AŞAMA 1: İPUCU YAZMA (writing_clues) ====== */}
          {state.phase === 'writing_clues' && cr && (
            <div className="card stage-card">
              <div className="stage-header">
                <div>
                  <span className="badge badge-violet" style={{ marginBottom: 6 }}>
                    ADIM 1 & 2 — ŞİFRELEME
                  </span>
                  <h2 style={{ fontSize: '1.4rem' }}>
                    {amEncThisRound ? '🔐 Bu Turun Şifreleyicisi Sensin!' : '⏳ Şifreleyiciler İpuçlarını Yazıyor...'}
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className={`badge ${cr.white.cluesSubmitted ? 'badge-mint' : 'badge-white'}`}>
                    ⚪ {getPlayer(cr.white.encryptorId)?.name}: {cr.white.cluesSubmitted ? 'Hazır ✓' : 'Yazıyor...'}
                  </span>
                  {cr.black && (
                    <span className={`badge ${cr.black.cluesSubmitted ? 'badge-mint' : 'badge-black'}`}>
                      ⚫ {getPlayer(cr.black.encryptorId)?.name}: {cr.black.cluesSubmitted ? 'Hazır ✓' : 'Yazıyor...'}
                    </span>
                  )}
                </div>
              </div>

              <HourglassWidget hourglass={g.hourglass} teamNames={state.teamNames} />

              {amEncThisRound && myEncSide && !myEncSide.cluesSubmitted ? (
                <form onSubmit={handleClueSubmit}>
                  {/* Gizli 3 Haneli Kod Kartı (Varsayılan olarak gizli — yan yana oynarken güvenli!) */}
                  <div className="secret-code-box">
                    <div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, opacity: 0.9 }}>
                        🃏 GİZLİ KOD KARTIN (SADECE SEN GÖRÜYORSUN)
                      </div>
                      <div style={{ fontSize: '0.9rem', opacity: 0.95 }}>
                        {showSecretCode
                          ? 'Takım arkadaşlarının aşağıdaki 3 rakamı tam bu sırayla bilmesini sağla!'
                          : 'Yanındakilerin görmemesi için kod gizli. Bakmak için butona dokun!'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <div className="code-digits-row">
                        {myEncSide.code.map((num, idx) => (
                          <React.Fragment key={idx}>
                            <span
                              className="code-digit-pill"
                              style={
                                showSecretCode
                                  ? undefined
                                  : { background: '#23203b', color: '#ffd93d' }
                              }
                            >
                              {showSecretCode ? num : '?'}
                            </span>
                            {idx < 2 && <span style={{ fontWeight: 800, fontSize: '1.2rem' }}>·</span>}
                          </React.Fragment>
                        ))}
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${showSecretCode ? 'btn-pink' : 'btn-yellow'}`}
                        onClick={() => setShowSecretCode((v) => !v)}
                      >
                        {showSecretCode ? <EyeOff size={15} /> : <Eye size={15} />}
                        {showSecretCode ? 'Kodu Gizle' : 'Kodu Göster'}
                      </button>
                    </div>
                  </div>

                  {/* 3 İpucu Giriş Satırı */}
                  {myEncSide.code.map((slotNum, idx) => {
                    const targetWord = g.keywords[myTeam]?.[slotNum - 1];
                    return (
                      <div key={idx} className="clue-input-row">
                        <div style={{ minWidth: 135 }}>
                          <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--ink-soft)' }}>
                            {idx + 1}. İPUCU
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <span
                              className="slot-num"
                              style={{
                                marginBottom: 0,
                                background: showSecretCode ? 'var(--ink)' : 'var(--violet)',
                              }}
                            >
                              {showSecretCode ? slotNum : '?'}
                            </span>
                            <strong className="font-display" style={{ fontSize: '1.02rem' }}>
                              {showSecretCode ? targetWord : 'Gizli Kelime'}
                            </strong>
                          </div>
                        </div>
                        <input
                          className="input"
                          placeholder={
                            showSecretCode
                              ? `"${targetWord}" için yaratıcı bir ipucu yaz...`
                              : `${idx + 1}. ipucu (kodu görmek için "Kodu Göster"e bas)...`
                          }
                          maxLength={80}
                          value={clueInputs[idx]}
                          onChange={(e) => handleClueChange(idx, e.target.value)}
                          required
                        />
                      </div>
                    );
                  })}

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginTop: 14,
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                      ⚠️ Yasak: Harf sayısı, baş harf, kafiye, konum, tekrar ipucu ve kelimenin kendisi!
                    </div>
                    <button
                      type="submit"
                      className="btn btn-mint"
                      disabled={submitting || isPaused}
                      style={{ padding: '12px 24px' }}
                    >
                      <Send size={17} /> {submitting ? 'Gönderiliyor...' : 'İpuçlarını Gönder!'}
                    </button>
                  </div>
                </form>
              ) : amEncThisRound && myEncSide?.cluesSubmitted ? (
                <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>✅</div>
                  <h3>İpuçların Kilitlendi!</h3>
                  <p style={{ color: 'var(--ink-soft)', marginTop: 4 }}>
                    Rakip takımın Şifreleyicisi ipuçlarını bitirdiğinde tahmin aşamasına geçilecek.
                  </p>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                  <div style={{ fontSize: '2.6rem', marginBottom: 8 }}>🕵️‍♀️</div>
                  <h3>Şifreleyiciler Gizli Kodları Hazırlıyor</h3>
                  <p style={{ color: 'var(--ink-soft)', marginTop: 6, maxWidth: 480, marginInline: 'auto' }}>
                    Bu arada sağdaki <strong>Çift Taraflı Not Kağıdı</strong> üzerinden geçmiş ipuçlarını inceleyebilir veya takım sohbetinde strateji konuşabilirsin!
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ====== AŞAMA 2: TAHMİN (guessing_white / guessing_black) ====== */}
          {activeClueTeam && activeSide && (
            <div className="card stage-card">
              <div className="stage-header">
                <div>
                  <span className={`badge ${activeClueTeam === 'white' ? 'badge-white' : 'badge-black'}`} style={{ marginBottom: 6 }}>
                    {activeClueTeam === 'white' ? '⚪ BEYAZ TAKIM ŞİFRESİ' : '⚫ SİYAH TAKIM ŞİFRESİ'}
                  </span>
                  <h2 style={{ fontSize: '1.38rem' }}>
                    {getPlayer(activeSide.encryptorId)?.avatar}{' '}
                    {getPlayer(activeSide.encryptorId)?.name} 3 İpucu Verdi!
                  </h2>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className={`badge ${activeSide.ownGuessSubmitted ? 'badge-mint' : 'badge-violet'}`}>
                    Çözme ({state.teamNames[activeClueTeam]}): {activeSide.ownGuessSubmitted ? 'Kilitli ✓' : 'Düşünüyor...'}
                  </span>
                  {g.roundNumber >= 2 && (
                    <span className={`badge ${activeSide.opponentGuessSubmitted ? 'badge-mint' : 'badge-pink'}`}>
                      Araya Girme: {activeSide.opponentGuessSubmitted ? 'Kilitli ✓' : 'Düşünüyor...'}
                    </span>
                  )}
                </div>
              </div>

              {/* Rol Açıklama Kutusu */}
              {(() => {
                const amActiveEncryptor = activeSide.encryptorId === myId;
                const isRound1Opp = !isDefending && g.roundNumber === 1;
                const myTeamLocked = isDefending ? activeSide.ownGuessSubmitted : activeSide.opponentGuessSubmitted;

                return (
                  <>
                    {amActiveEncryptor && (
                      <div
                        className="card card-compact"
                        style={{
                          background: 'var(--yellow-light)',
                          marginBottom: 14,
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div>
                          <strong>🤫 Şifreleyici Sessizlik Kuralı:</strong> Kendi ipuçların çözülürken tartışmaya
                          katılamaz, mimik veya ek ipucu veremezsin! (Gizli kodun:{' '}
                          <span className="font-mono" style={{ fontWeight: 800 }}>
                            {showSecretCode ? activeSide.code?.join(' · ') : '? · ? · ?'}
                          </span>
                          )
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setShowSecretCode((v) => !v)}
                        >
                          {showSecretCode ? <EyeOff size={14} /> : <Eye size={14} />}
                          {showSecretCode ? 'Kodu Gizle' : 'Kodu Göster'}
                        </button>
                      </div>
                    )}

                    {isRound1Opp && (
                      <div
                        className="card card-compact"
                        style={{ background: 'var(--sky-light)', marginBottom: 14 }}
                      >
                        <strong>📘 1. Tur Kuralı:</strong> 1. turda geçmiş ipucu olmadığı için rakibin koduna araya
                        girme yapılmaz! İpuçlarını dikkatlice incele; birazdan gerçek kod açılınca Not Kağıdına işlenecek.
                      </div>
                    )}

                    {!amActiveEncryptor && !isRound1Opp && !myTeamLocked && (
                      <div
                        className="card card-compact"
                        style={{
                          background: isDefending ? 'var(--mint-light)' : 'var(--pink-light)',
                          marginBottom: 14,
                        }}
                      >
                        {isDefending ? (
                          <>
                            <strong>🎯 Görevin (Şifre Çözme):</strong> Takım arkadaşınla gizli kelimelerinize bakarak
                            her ipucunun hangi kelime numarasına (<code>1–4</code>) ait olduğunu seç!
                          </>
                        ) : (
                          <>
                            <strong>⚡ Görevin (Araya Girme!):</strong> Not Kağıdındaki geçmiş ipuçlarından yola çıkarak
                            rakibin 3 haneli kodunu doğru tahmin et ve <strong>+1 ⚪ Ele Geçirme Jetonu</strong> kap!
                          </>
                        )}
                      </div>
                    )}

                    {/* 3 İpucu ve Rakam Seçiciler */}
                    {activeSide.clues?.map((clueText, idx) => {
                      const canInteract = !amActiveEncryptor && !isRound1Opp && !myTeamLocked;
                      const chosen = guessSlots[idx];
                      return (
                        <div key={idx} className="guess-clue-row">
                          <div>
                            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink-soft)' }}>
                              {idx + 1}. İPUCU
                            </div>
                            <div className="clue-text-big">“{clueText}”</div>
                          </div>

                          {canInteract ? (
                            <div className="digit-selector">
                              {[1, 2, 3, 4].map((d) => {
                                const isSel = chosen === d;
                                const usedOther = guessSlots.some((v, i) => i !== idx && v === d);
                                return (
                                  <button
                                    key={d}
                                    type="button"
                                    className={`digit-btn ${isSel ? 'selected' : ''} ${usedOther ? 'used-elsewhere' : ''}`}
                                    onClick={() => handlePickDigit(idx, d)}
                                  >
                                    {d}
                                  </button>
                                );
                              })}
                            </div>
                          ) : myTeamLocked && !amActiveEncryptor && !isRound1Opp ? (
                            <span className="code-digit-pill" style={{ width: 38, height: 38, fontSize: '1.1rem' }}>
                              {(isDefending ? activeSide.ownGuess : activeSide.opponentGuess)?.[idx]}
                            </span>
                          ) : null}
                        </div>
                      );
                    })}

                    {/* Kilitle Butonu */}
                    {!amActiveEncryptor && !isRound1Opp && !myTeamLocked && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                          Seçilen Kod:{' '}
                          <span className="font-mono" style={{ fontSize: '1.08rem', color: 'var(--violet)' }}>
                            {guessSlots.map((v) => v ?? '?').join(' · ')}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`btn ${isDefending ? 'btn-mint' : 'btn-pink'}`}
                          disabled={submitting || isPaused || guessSlots.some((v) => v === null)}
                          onClick={handleLockGuess}
                        >
                          <Lock size={17} /> {isDefending ? 'Takım Tahminini Kilitle' : 'Araya Girme Tahminini Kilitle'}
                        </button>
                      </div>
                    )}

                    {myTeamLocked && !amActiveEncryptor && !isRound1Opp && (
                      <div
                        style={{
                          marginTop: 12,
                          padding: 12,
                          borderRadius: 12,
                          background: 'var(--mint-light)',
                          border: '2px solid var(--ink)',
                          fontWeight: 700,
                          textAlign: 'center',
                        }}
                      >
                        ✅ Tahmininiz kilitlendi! Diğer takımın kararını vermesi bekleniyor...
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* ====== AŞAMA 3: KOD AÇIKLANMASI (reveal_white / reveal_black) ====== */}
          {revealTeam && revealSide && (
            <div className="card stage-card">
              <div className="stage-header">
                <div>
                  <span className="badge badge-yellow" style={{ marginBottom: 6 }}>
                    ✨ ADIM 7 — KOD AÇIKLANDI!
                  </span>
                  <h2 style={{ fontSize: '1.42rem' }}>
                    {state.teamNames[revealTeam]} Şifresi Çözümlendi
                  </h2>
                </div>
                <span className="badge badge-violet">Not Kağıdına İşlendi ✓</span>
              </div>

              {/* 3 İpucunun Gerçek Karşılıkları */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 14 }}>
                {revealSide.clues?.map((clue, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 10,
                      borderRadius: 13,
                      border: '2px solid var(--ink)',
                      background: '#fffdf7',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--ink-soft)' }}>
                      {idx + 1}. İPUCU
                    </div>
                    <div className="font-display" style={{ fontWeight: 700, fontSize: '1rem', margin: '3px 0 6px' }}>
                      “{clue}”
                    </div>
                    <span className="slot-num" style={{ marginBottom: 0 }}>
                      {revealSide.code[idx]}
                    </span>
                  </div>
                ))}
              </div>

              {/* Karşılaştırma Kutuları */}
              <div className="reveal-grid">
                <div className="reveal-box truth">
                  <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>🃏 GERÇEK KOD</div>
                  <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: 4 }}>
                    {revealSide.code.join(' · ')}
                  </div>
                </div>

                <div className={`reveal-box ${revealSide.outcome.ownCorrect ? 'success' : 'fail'}`}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                    {state.teamNames[revealTeam]} TAHMİNİ
                  </div>
                  <div className="font-mono" style={{ fontSize: '1.55rem', fontWeight: 800, margin: '4px 0' }}>
                    {revealSide.ownGuess?.join(' · ')}
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    {revealSide.outcome.ownCorrect ? (
                      <>
                        <CheckCircle2 size={16} /> Doğru Çözüldü!
                      </>
                    ) : (
                      <>
                        <XCircle size={16} />{' '}
                        {isThreePlayer ? 'Hata! Araya Giren +1 Jeton!' : 'İletişim Hatası! (+1 ⚫)'}
                      </>
                    )}
                  </div>
                </div>

                {revealSide.outcome.interceptAttempted ? (
                  <div className={`reveal-box ${revealSide.outcome.interceptCorrect ? 'success' : 'neutral'}`}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                      ARAYA GİRME ({state.teamNames[revealTeam === 'white' ? 'black' : 'white']})
                    </div>
                    <div className="font-mono" style={{ fontSize: '1.55rem', fontWeight: 800, margin: '4px 0' }}>
                      {revealSide.opponentGuess?.join(' · ')}
                    </div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800 }}>
                      {revealSide.outcome.interceptCorrect
                        ? '⚡ ELE GEÇİRİLDİ! (+1 ⚪)'
                        : 'Kaçırıldı (Ceza Yok)'}
                    </div>
                  </div>
                ) : (
                  <div className="reveal-box neutral">
                    <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>ARAYA GİRME</div>
                    <div style={{ fontSize: '0.86rem', marginTop: 10, color: 'var(--ink-soft)', fontWeight: 700 }}>
                      1. turda araya girme yapılmaz
                    </div>
                  </div>
                )}
              </div>

              {/* Dağıtılan Jeton Özeti */}
              {revealSide.outcome.tokensAwarded?.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                  {revealSide.outcome.tokensAwarded.map((t, i) => (
                    <div
                      key={i}
                      style={{
                        padding: '9px 14px',
                        borderRadius: 12,
                        border: '2px solid var(--ink)',
                        background: t.type === 'intercept' ? 'var(--mint-light)' : 'var(--danger-light)',
                        fontWeight: 800,
                        fontSize: '0.9rem',
                      }}
                    >
                      {t.type === 'intercept' ? '⚪ +1 Ele Geçirme Jetonu → ' : '⚫ +1 İletişim Hatası Jetonu → '}
                      {state.teamNames[t.team]} ({t.reason})
                    </div>
                  ))}
                </div>
              )}

              {/* Devam Et Butonları */}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-soft)', fontWeight: 700 }}>
                  Hazır olanlar: {g.readyForNext?.length || 0} oyuncu (İki takımdan da onay gelince ilerler)
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn ${amReady ? 'btn-mint' : 'btn-primary'}`}
                    onClick={() => onReadyNext(false)}
                    disabled={amReady || isPaused}
                  >
                    {amReady ? '✓ Hazırsın!' : 'Hazırım / Devam Et'} <ArrowRight size={16} />
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      className="btn btn-yellow"
                      onClick={() => onReadyNext(true)}
                      disabled={isPaused}
                      title="Tüm oyuncuları beklemeden sonraki aşamaya geç"
                    >
                      Hemen Geç →
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ====== AŞAMA 4: BERABERLİK BOZMA — KELİME TAHMİNİ ====== */}
          {state.phase === 'tiebreaker_words' && g.tiebreaker && (
            <div className="card stage-card">
              <div className="stage-header">
                <div>
                  <span className="badge badge-pink" style={{ marginBottom: 6 }}>
                    ⚖️ BERABERLİK BOZMA — KELİME TAHMİNİ!
                  </span>
                  <h2 style={{ fontSize: '1.4rem' }}>
                    Puanlar Eşit! Rakibin 4 Gizli Kelimesini Tahmin Et
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <span className={`badge ${g.tiebreaker.submitted.white ? 'badge-mint' : 'badge-white'}`}>
                    ⚪ {g.tiebreaker.submitted.white ? 'Gönderdi ✓' : 'Yazıyor...'}
                  </span>
                  <span className={`badge ${g.tiebreaker.submitted.black ? 'badge-mint' : 'badge-black'}`}>
                    ⚫ {g.tiebreaker.submitted.black ? 'Gönderdi ✓' : 'Yazıyor...'}
                  </span>
                </div>
              </div>

              <div className="card card-compact" style={{ background: 'var(--yellow-light)', marginBottom: 14 }}>
                <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Sağdaki Not Kağıdından rakibinizin (<strong>{state.teamNames[myTeam === 'white' ? 'black' : 'white']}</strong>)
                tüm ipuçlarına bakın ve 1–4 numaralı gizli Anahtar Kelimelerini tahmin edin. En çok doğru kelimeyi bilen kazanır!
              </div>

              {g.tiebreaker.submitted[myTeam] ? (
                <div style={{ textAlign: 'center', padding: 24 }}>
                  <h3>✅ Kelime Tahminleriniz Gönderildi!</h3>
                  <p style={{ color: 'var(--ink-soft)', marginTop: 6 }}>
                    Rakip takımın tahminlerini kilitlemesi bekleniyor...
                  </p>
                </div>
              ) : (
                <form onSubmit={handleLockTiebreaker}>
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="clue-input-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 120 }}>
                        <span className="slot-num" style={{ marginBottom: 0 }}>{idx + 1}</span>
                        <strong>Rakip Kelime #{idx + 1}</strong>
                      </div>
                      <input
                        className="input"
                        placeholder={`#${idx + 1} numaralı gizli kelime tahmini...`}
                        value={tbWords[idx]}
                        maxLength={40}
                        onChange={(e) => handleTbWordChange(idx, e.target.value)}
                      />
                    </div>
                  ))}
                  <button
                    type="submit"
                    className="btn btn-pink"
                    style={{ width: '100%', marginTop: 10, padding: 13 }}
                    disabled={submitting}
                  >
                    <Sparkles size={18} /> Kelime Tahminlerini Kilitle!
                  </button>
                </form>
              )}
            </div>
          )}

          {/* ====== AŞAMA 5: OYUN SONU (game_over) ====== */}
          {state.phase === 'game_over' && g.result && (
            <div className="card stage-card">
              <div className="winner-banner">
                <Trophy size={42} style={{ marginBottom: 6 }} />
                <h2 style={{ fontSize: '2rem', lineHeight: 1.15 }}>
                  {g.result.winner === 'draw'
                    ? '🤝 ORTAK ZAFER!'
                    : `🏆 ${state.teamNames[g.result.winner]} KAZANDI!`}
                </h2>
                <p style={{ fontWeight: 700, marginTop: 8, fontSize: '1.02rem' }}>
                  {g.result.reason}
                </p>
              </div>

              {/* Tüm Gizli Anahtar Kelimelerin Açıklanması */}
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
                <Eye size={19} color="#6C5CE7" /> Tüm Gizli Anahtar Kelimeler Açıklandı!
              </h3>

              <div className="teams-grid" style={{ marginBottom: 16 }}>
                <div className="card card-compact team-board-white">
                  <div style={{ fontWeight: 800, marginBottom: 8 }}>⚪ {state.teamNames.white}</div>
                  {g.keywords.white?.map((w, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                      <span className="slot-num" style={{ marginBottom: 0 }}>{i + 1}</span>
                      <strong className="font-display">{w}</strong>
                    </div>
                  ))}
                </div>

                {!isThreePlayer && g.keywords.black?.length > 0 && (
                  <div className="card card-compact team-board-black">
                    <div style={{ fontWeight: 800, marginBottom: 8 }}>⚫ {state.teamNames.black}</div>
                    {g.keywords.black.map((w, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                        <span className="slot-num" style={{ marginBottom: 0, background: 'var(--yellow)', color: 'var(--ink)' }}>
                          {i + 1}
                        </span>
                        <strong className="font-display">{w}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Beraberlik Bozma Kelime Sonuçları (varsa) */}
              {g.result.tiebreakerResults && (
                <div className="card card-compact" style={{ background: 'var(--violet-light)', marginBottom: 16 }}>
                  <h4 style={{ marginBottom: 8 }}>⚖️ Kelime Tahmini Sonuçları</h4>
                  <div className="teams-grid" style={{ marginBottom: 0 }}>
                    <div>
                      <strong>⚪ {state.teamNames.white} ({g.result.tiebreakerResults.white.count}/4):</strong>
                      <ul style={{ paddingLeft: 18, marginTop: 4, fontSize: '0.88rem' }}>
                        {g.result.tiebreakerResults.white.guesses.map((guess, i) => (
                          <li key={i}>
                            #{i + 1}: {guess || '(boş)'}{' '}
                            {g.result.tiebreakerResults.white.matches[i] ? '✅' : '❌'}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <strong>⚫ {state.teamNames.black} ({g.result.tiebreakerResults.black.count}/4):</strong>
                      <ul style={{ paddingLeft: 18, marginTop: 4, fontSize: '0.88rem' }}>
                        {g.result.tiebreakerResults.black.guesses.map((guess, i) => (
                          <li key={i}>
                            #{i + 1}: {guess || '(boş)'}{' '}
                            {g.result.tiebreakerResults.black.matches[i] ? '✅' : '❌'}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Tekrar Oyna / Lobiye Dön */}
              {isHost ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    className="btn btn-mint"
                    style={{ flex: 1, padding: 14 }}
                    onClick={() => onPlayAgain(false)}
                  >
                    <RotateCcw size={18} /> Yeni Kelimelerle Tekrar Oyna!
                  </button>
                  <button
                    className="btn btn-yellow"
                    style={{ padding: 14 }}
                    onClick={() => onPlayAgain(true)}
                  >
                    <Home size={18} /> Lobiye Dön
                  </button>
                </div>
              ) : (
                <div style={{ textAlign: 'center', fontWeight: 700, color: 'var(--ink-soft)', padding: 10 }}>
                  ⏳ Oda kurucusunun yeni oyun başlatması bekleniyor...
                </div>
              )}
            </div>
          )}
        </div>

        {/* SAĞ SÜTUN: Çift Taraflı Not Kağıdı + Sohbet */}
        <div className="game-right-col">
          <NoteSheet state={state} />
          <ChatPanel state={state} onSendChat={onSendChat} />
        </div>
      </div>
    </div>
  );
}
