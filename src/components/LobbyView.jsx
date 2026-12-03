import React, { useState, useEffect } from 'react';
import {
  Copy,
  Check,
  Shuffle,
  Play,
  Crown,
  Users,
  Timer,
  UserMinus,
  Link2,
  Shield,
} from 'lucide-react';
import ChatPanel from './ChatPanel.jsx';

export default function LobbyView({
  state,
  onSwitchTeam,
  onUpdateLobby,
  onShuffleTeams,
  onKickPlayer,
  onStartGame,
  onSendChat,
  onNotify,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [whiteName, setWhiteName] = useState(state.teamNames.white);
  const [blackName, setBlackName] = useState(state.teamNames.black);

  useEffect(() => {
    setWhiteName(state.teamNames.white);
    setBlackName(state.teamNames.black);
  }, [state.teamNames.white, state.teamNames.black]);

  const isHost = state.me?.isHost;
  const whitePlayers = state.players.filter((p) => p.team === 'white');
  const blackPlayers = state.players.filter((p) => p.team === 'black');
  const isThreeMode = state.mode === 'three_player';

  const copyText = async (text, setter, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      onNotify?.(`${label} kopyalandı!`, 'success');
      setTimeout(() => setter(false), 2000);
    } catch {
      onNotify?.('Kopyalanamadı, lütfen manuel seçin.', 'error');
    }
  };

  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${state.code}`;

  // Başlatma uygunluk mesajı
  let startBlockedReason = null;
  if (isThreeMode) {
    if (state.players.length !== 3) {
      startBlockedReason = `3 Kişilik Mod için tam 3 oyuncu gerekir (şu an ${state.players.length} kişi var).`;
    } else if (whitePlayers.length !== 2 || blackPlayers.length !== 1) {
      startBlockedReason = 'Beyaz Takımda 2 kişi, Araya Giren tarafında 1 kişi olmalıdır.';
    }
  } else {
    if (state.players.length < 4) {
      startBlockedReason = `Standart mod için en az 4 oyuncu gerekir (3 kişiyseniz 3 Kişilik Modu seçebilirsiniz!).`;
    } else if (whitePlayers.length < 2 || blackPlayers.length < 2) {
      startBlockedReason = 'Her iki takımda da en az 2 oyuncu olmalıdır.';
    }
  }

  return (
    <div className="lobby-wrap">
      {/* Oda Kodu & Davet Bandı */}
      <div className="card room-code-banner">
        <div>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, opacity: 0.9, marginBottom: 4 }}>
            🎉 OYUN LOBİSİ — ARKADAŞLARINI DAVET ET
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span className="room-code-big">{state.code}</span>
            <button
              className="btn btn-sm btn-yellow"
              onClick={() => copyText(state.code, setCopiedCode, 'Oda kodu')}
            >
              {copiedCode ? <Check size={15} /> : <Copy size={15} />}
              {copiedCode ? 'Kopyalandı' : 'Kodu Kopyala'}
            </button>
            <button
              className="btn btn-sm btn-mint"
              onClick={() => copyText(inviteUrl, setCopiedLink, 'Davet linki')}
            >
              {copiedLink ? <Check size={15} /> : <Link2 size={15} />}
              {copiedLink ? 'Link Kopyalandı!' : 'Davet Linkini Kopyala'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="badge" style={{ color: 'var(--ink)' }}>
            <Users size={14} /> {state.players.length} / 8 Oyuncu
          </span>
          {isHost && (
            <button className="btn btn-sm" onClick={onShuffleTeams}>
              <Shuffle size={15} /> Rastgele Dağıt
            </button>
          )}
        </div>
      </div>

      {/* Takım Panoları */}
      <div className="teams-grid">
        {/* Beyaz Takım */}
        <div className="card team-board-white">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
              <span style={{ fontSize: '1.35rem' }}>⚪</span>
              <input
                className="input"
                style={{ padding: '7px 10px', fontWeight: 800 }}
                value={whiteName}
                disabled={!isHost && state.me?.team !== 'white'}
                onChange={(e) => setWhiteName(e.target.value)}
                onBlur={() => {
                  if (whiteName.trim() && whiteName.trim() !== state.teamNames.white) {
                    onUpdateLobby({ teamNames: { white: whiteName.trim() } });
                  }
                }}
              />
            </div>
            <span className="badge badge-white">{whitePlayers.length} Oyuncu</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 110, marginBottom: 14 }}>
            {whitePlayers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 24, color: 'var(--ink-soft)', fontSize: '0.9rem' }}>
                Henüz oyuncu yok
              </div>
            ) : (
              whitePlayers.map((p) => (
                <div key={p.id} className="player-chip">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <span style={{ fontSize: '1.35rem' }}>{p.avatar}</span>
                    <strong>{p.name}</strong>
                    {p.id === state.me?.id && <span className="badge badge-mint">Sen</span>}
                    {p.isHost && <Crown size={15} color="#eab308" title="Oda Kurucusu" />}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {isHost && p.id !== state.me?.id && (
                      <>
                        <button
                          className="btn btn-sm"
                          title="Diğer takıma taşı"
                          onClick={() => onSwitchTeam('black', p.id)}
                        >
                          →
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          title="Odadan çıkar"
                          onClick={() => onKickPlayer(p.id)}
                        >
                          <UserMinus size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {state.me?.team !== 'white' && (
            <button className="btn btn-sky" style={{ width: '100%' }} onClick={() => onSwitchTeam('white')}>
              ⚪ {state.teamNames.white} Tarafına Geç
            </button>
          )}
        </div>

        {/* Siyah Takım / Araya Giren */}
        <div className="card team-board-black">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
              <span style={{ fontSize: '1.35rem' }}>{isThreeMode ? '🕵️' : '⚫'}</span>
              <input
                className="input"
                style={{ padding: '7px 10px', fontWeight: 800 }}
                value={blackName}
                disabled={!isHost && state.me?.team !== 'black'}
                onChange={(e) => setBlackName(e.target.value)}
                onBlur={() => {
                  if (blackName.trim() && blackName.trim() !== state.teamNames.black) {
                    onUpdateLobby({ teamNames: { black: blackName.trim() } });
                  }
                }}
              />
            </div>
            <span className="badge badge-black">
              {blackPlayers.length} {isThreeMode ? '/ 1 Araya Giren' : 'Oyuncu'}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 110, marginBottom: 14 }}>
            {blackPlayers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 24, opacity: 0.7, fontSize: '0.9rem' }}>
                Henüz oyuncu yok
              </div>
            ) : (
              blackPlayers.map((p) => (
                <div key={p.id} className="player-chip">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <span style={{ fontSize: '1.35rem' }}>{p.avatar}</span>
                    <strong>{p.name}</strong>
                    {p.id === state.me?.id && <span className="badge badge-mint" style={{ color: 'var(--ink)' }}>Sen</span>}
                    {p.isHost && <Crown size={15} color="#ffd93d" title="Oda Kurucusu" />}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {isHost && p.id !== state.me?.id && (
                      <>
                        <button
                          className="btn btn-sm"
                          title="Beyaz takıma taşı"
                          onClick={() => onSwitchTeam('white', p.id)}
                        >
                          ←
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          title="Odadan çıkar"
                          onClick={() => onKickPlayer(p.id)}
                        >
                          <UserMinus size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {state.me?.team !== 'black' && (
            <button className="btn btn-pink" style={{ width: '100%' }} onClick={() => onSwitchTeam('black')}>
              {isThreeMode ? '🕵️ Araya Giren Ol' : `⚫ ${state.teamNames.black} Tarafına Geç`}
            </button>
          )}
        </div>
      </div>

      {/* Ayarlar & Lobi Sohbeti */}
      <div className="lobby-settings-grid">
        <div className="card">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Shield size={20} color="#6C5CE7" /> Oyun Ayarları
          </h3>

          <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 4 }}>Oyun Modu</div>
          <div className="mode-pills">
            <button
              type="button"
              disabled={!isHost}
              className={`mode-option ${!isThreeMode ? 'active' : ''}`}
              onClick={() => onUpdateLobby({ mode: 'standard' })}
            >
              <div style={{ fontWeight: 800 }}>⚔️ Standart Mod (4–8)</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                2 takım yarışır, 2 Ele Geçirme kazandırır
              </div>
            </button>

            <button
              type="button"
              disabled={!isHost}
              className={`mode-option ${isThreeMode ? 'active' : ''}`}
              onClick={() => onUpdateLobby({ mode: 'three_player' })}
            >
              <div style={{ fontWeight: 800 }}>🕵️ 3 Kişilik Özel Mod</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-soft)' }}>
                2 kişilik takıma karşı 1 Araya Giren (5 tur)
              </div>
            </button>
          </div>

          {/* Kum Saati Ayarı */}
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 13,
              border: '2px solid var(--ink)',
              background: '#fffdf7',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Timer size={18} color="#ff922b" />
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                    Kum Saati (
                    {state.settings.hourglassSeconds >= 60 && state.settings.hourglassSeconds % 60 === 0
                      ? `${state.settings.hourglassSeconds / 60} dk`
                      : `${state.settings.hourglassSeconds} sn`}
                    )
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)' }}>
                    Bir Şifreleyici bitirince diğeri için geri sayım başlar
                  </div>
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, cursor: isHost ? 'pointer' : 'default' }}>
                <input
                  type="checkbox"
                  checked={state.settings.enableHourglass}
                  disabled={!isHost}
                  onChange={(e) => onUpdateLobby({ settings: { enableHourglass: e.target.checked } })}
                  style={{ width: 18, height: 18 }}
                />
                {state.settings.enableHourglass ? 'Açık' : 'Kapalı'}
              </label>
            </div>

            {state.settings.enableHourglass && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 10 }}>
                {[
                  { secs: 30, label: '30 sn (Klasik)' },
                  { secs: 60, label: '1 Dakika' },
                  { secs: 120, label: '2 Dakika' },
                  { secs: 180, label: '3 Dakika' },
                ].map((opt) => {
                  const selected = state.settings.hourglassSeconds === opt.secs;
                  return (
                    <button
                      key={opt.secs}
                      type="button"
                      disabled={!isHost}
                      className={`btn btn-sm ${selected ? 'btn-yellow' : ''}`}
                      onClick={() => onUpdateLobby({ settings: { hourglassSeconds: opt.secs } })}
                    >
                      ⏱️ {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Başlat Butonu */}
          <div style={{ marginTop: 18 }}>
            {startBlockedReason && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: 'var(--yellow-light)',
                  border: '2px solid var(--ink)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                ℹ️ {startBlockedReason}
              </div>
            )}

            {isHost ? (
              <button
                className="btn btn-mint"
                style={{ width: '100%', padding: '14px', fontSize: '1.1rem' }}
                disabled={Boolean(startBlockedReason)}
                onClick={onStartGame}
              >
                <Play size={20} /> OYUNU BAŞLAT!
              </button>
            ) : (
              <div
                style={{
                  textAlign: 'center',
                  padding: 12,
                  borderRadius: 13,
                  background: 'var(--violet-light)',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                }}
              >
                ⏳ Oda kurucusunun oyunu başlatması bekleniyor...
              </div>
            )}
          </div>
        </div>

        {/* Lobi Sohbeti */}
        <ChatPanel
          state={state}
          onSendChat={onSendChat}
          lobbyMode
        />
      </div>
    </div>
  );
}
