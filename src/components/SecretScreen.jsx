import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';

export default function SecretScreen({ state, highlightSlots = [] }) {
  const [hidden, setHidden] = useState(false);
  const myTeam = state.me?.team;
  const isThreePlayer = state.game?.mode === 'three_player';

  // 3 kişilik modda Araya Giren'in kendi gizli kelime ekranı yoktur
  if (isThreePlayer && myTeam === 'black') {
    return (
      <div className="secret-screen secret-screen-black">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '1.4rem' }}>🕵️</span>
            <div>
              <div className="font-display" style={{ fontSize: '1.08rem', fontWeight: 700 }}>
                ARAYA GİREN GÖREVİ
              </div>
              <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>
                5 tur bitmeden <strong>2 Ele Geçirme Jetonu</strong> topla! Rakibin hataları da sana jeton kazandırır.
              </div>
            </div>
          </div>
          <span className="badge badge-black">
            {state.game.tokens.black.intercept} / 2 Jeton
          </span>
        </div>
      </div>
    );
  }

  const keywords = myTeam ? state.game?.keywords?.[myTeam] : null;
  if (!keywords) return null;

  const isWhite = myTeam === 'white';

  return (
    <div className={`secret-screen ${isWhite ? 'secret-screen-white' : 'secret-screen-black'}`}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={19} color={isWhite ? '#0284c7' : '#ffd93d'} />
          <span className="font-display" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
            GİZLİ ANAHTAR KELİMELERİNİZ ({state.teamNames[myTeam]})
          </span>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setHidden((h) => !h)}
          title="Ekrandaki kelimeleri geçici gizle"
        >
          {hidden ? <Eye size={14} /> : <EyeOff size={14} />}
          {hidden ? 'Göster' : 'Gizle'}
        </button>
      </div>

      <div className="keyword-slots-grid">
        {keywords.map((word, idx) => {
          const slotNum = idx + 1;
          const isHighlighted = highlightSlots.includes(slotNum);
          return (
            <div
              key={slotNum}
              className={`keyword-slot-card slot-${slotNum} ${isHighlighted ? 'highlighted' : ''}`}
            >
              <div className="slot-num">{slotNum}</div>
              <div className="slot-word">{hidden ? '••••••' : word}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
