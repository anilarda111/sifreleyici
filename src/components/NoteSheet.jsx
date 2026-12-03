import React, { useState, useEffect } from 'react';
import { ClipboardList } from 'lucide-react';

export default function NoteSheet({ state }) {
  const isThreePlayer = state.game?.mode === 'three_player';
  const [activeSheet, setActiveSheet] = useState('white');

  // Aşamaya göre ilgili tarafın not kağıdını öne getir
  useEffect(() => {
    if (isThreePlayer) {
      setActiveSheet('white');
      return;
    }
    if (state.phase === 'guessing_white' || state.phase === 'reveal_white') {
      setActiveSheet('white');
    } else if (state.phase === 'guessing_black' || state.phase === 'reveal_black') {
      setActiveSheet('black');
    }
  }, [state.phase, isThreePlayer]);

  const sheetData = state.game?.sheets?.[activeSheet];
  if (!sheetData) return null;

  const ownKeywords = state.game?.keywords?.[activeSheet]; // Sadece kendi takımımız veya oyun bittiğinde dolu gelir

  return (
    <div className="card card-compact">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800 }}>
          <ClipboardList size={19} color="#6C5CE7" />
          <span className="font-display">Çift Taraflı Not Kağıdı</span>
        </div>
        <span className="badge badge-violet">{sheetData.rounds.length} Tur Kayıtlı</span>
      </div>

      {!isThreePlayer && (
        <div className="sheet-tabs">
          <button
            type="button"
            className={`sheet-tab ${activeSheet === 'white' ? 'active-white' : ''}`}
            onClick={() => setActiveSheet('white')}
          >
            ⚪ {state.teamNames.white}
          </button>
          <button
            type="button"
            className={`sheet-tab ${activeSheet === 'black' ? 'active-black' : ''}`}
            onClick={() => setActiveSheet('black')}
          >
            ⚫ {state.teamNames.black}
          </button>
        </div>
      )}

      {/* 1-2-3-4 Anahtar Kelime Sütunları (Her tur sonu otomatik işlenir) */}
      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--ink-soft)', marginBottom: 4 }}>
        🔑 KELİME NUMARASINA GÖRE İPUCU GEÇMİŞİ
      </div>
      <div className="sheet-clues-columns">
        {[1, 2, 3, 4].map((slot) => {
          const entries = sheetData.keywordClues[slot] || [];
          const knownWord = ownKeywords?.[slot - 1];
          return (
            <div key={slot} className="sheet-word-col">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="slot-num" style={{ marginBottom: 0, width: 22, height: 22, fontSize: '0.78rem' }}>
                    {slot}
                  </span>
                  <strong style={{ fontSize: '0.84rem' }}>
                    {knownWord ? knownWord : `Gizli Kelime #${slot}`}
                  </strong>
                </div>
              </div>

              <div style={{ minHeight: 28 }}>
                {entries.length === 0 ? (
                  <span style={{ fontSize: '0.76rem', color: 'var(--ink-soft)', fontStyle: 'italic' }}>
                    Henüz ipucu yok
                  </span>
                ) : (
                  entries.map((item, idx) => (
                    <span key={idx} className="sheet-clue-tag">
                      <span style={{ opacity: 0.55 }}>T{item.roundNumber}:</span> {item.clue}
                    </span>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tur Geçmişi (Round 01 - Round 08) */}
      <div style={{ marginTop: 14 }}>
        <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--ink-soft)', marginBottom: 6 }}>
          📋 TUR GEÇMİŞİ (? Tahmin | i Gerçek Kod)
        </div>
        {sheetData.rounds.length === 0 ? (
          <div
            style={{
              padding: 12,
              textAlign: 'center',
              fontSize: '0.82rem',
              color: 'var(--ink-soft)',
              background: '#fafafa',
              borderRadius: 10,
              border: '1.5px dashed rgba(30,27,46,0.2)',
            }}
          >
            Tamamlanan tur yok. İlk kod açıldığında buraya kaydedilecek!
          </div>
        ) : (
          <div style={{ maxHeight: 210, overflowY: 'auto', paddingRight: 2 }}>
            {[...sheetData.rounds].reverse().map((r) => (
              <div key={r.roundNumber} className="sheet-round-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <strong>Tur 0{r.roundNumber}</strong>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {r.interceptCorrect && (
                      <span className="badge badge-mint" style={{ fontSize: '0.7rem', padding: '2px 7px' }}>
                        ⚡ Ele Geçirildi
                      </span>
                    )}
                    {!r.ownCorrect && (
                      <span className="badge badge-pink" style={{ fontSize: '0.7rem', padding: '2px 7px' }}>
                        💥 İletişim Hatası
                      </span>
                    )}
                    <span className="font-mono" style={{ fontWeight: 800, fontSize: '0.8rem' }}>
                      i: {r.code.join('.')}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {r.clues.map((c, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '2px 6px',
                        borderRadius: 6,
                        background: idx % 2 === 0 ? 'rgba(108,92,231,0.06)' : 'transparent',
                      }}
                    >
                      <span>
                        <strong>{idx + 1}.</strong> {c}
                      </span>
                      <span className="font-mono" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                        ?:{r.ownGuess?.[idx] ?? '-'} | <strong>i:{r.code[idx]}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
