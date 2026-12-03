import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, Lock, Send, VolumeX } from 'lucide-react';

export default function ChatPanel({ state, onSendChat, lobbyMode = false }) {
  const [channel, setChannel] = useState(lobbyMode ? 'public' : 'team');
  const [text, setText] = useState('');
  const listRef = useRef(null);

  const myId = state.me?.id;
  const cr = state.game?.currentRound;

  // Kural 7 Adım 4: Aktif şifreleyici kendi takımının tahmin aşamasında takım sohbetine yazamaz
  const isEncryptorMuted =
    !lobbyMode &&
    channel === 'team' &&
    Boolean(
      (state.phase === 'guessing_white' && cr?.white?.encryptorId === myId) ||
        (state.phase === 'guessing_black' && cr?.black?.encryptorId === myId)
    );

  const messages = channel === 'team' && !lobbyMode ? state.chat.team : state.chat.public;

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, channel]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim() || isEncryptorMuted) return;
    const ok = await onSendChat(lobbyMode ? 'public' : channel, text.trim());
    if (ok) setText('');
  };

  return (
    <div className="card card-compact">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 800 }}>
          <MessageSquare size={18} color="#6C5CE7" />
          <span className="font-display">Sohbet</span>
        </div>

        {!lobbyMode && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn btn-sm ${channel === 'team' ? 'btn-primary' : ''}`}
              onClick={() => setChannel('team')}
            >
              <Lock size={13} /> Takım ({state.chat.team.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${channel === 'public' ? 'btn-yellow' : ''}`}
              onClick={() => setChannel('public')}
            >
              💬 Genel ({state.chat.public.length})
            </button>
          </div>
        )}
      </div>

      <div className="chat-messages" ref={listRef}>
        {messages.length === 0 ? (
          <div style={{ margin: 'auto', color: 'var(--ink-soft)', fontSize: '0.84rem', textAlign: 'center' }}>
            {channel === 'team' && !lobbyMode
              ? '🔒 Bu sohbet sadece kendi takım arkadaşlarına görünür!'
              : '💬 Henüz mesaj yok. Arkadaşlarına selam ver!'}
          </div>
        ) : (
          messages.map((m) =>
            m.system ? (
              <div key={m.id} className="chat-msg system">
                {m.text}
              </div>
            ) : (
              <div key={m.id} className="chat-msg">
                <span style={{ marginRight: 5 }}>{m.avatar}</span>
                <strong style={{ color: m.team === 'white' ? '#0284c7' : '#6c5ce7' }}>
                  {m.name}:
                </strong>{' '}
                <span>{m.text}</span>
              </div>
            )
          )
        )}
      </div>

      {isEncryptorMuted ? (
        <div
          style={{
            padding: '9px 12px',
            borderRadius: 11,
            background: 'var(--pink-light)',
            border: '2px solid var(--ink)',
            fontSize: '0.82rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <VolumeX size={16} />
          Şifreleyici olarak bu aşamada takım sohbetine yazamazsınız! (Sessizlik kuralı 🤫)
        </div>
      ) : (
        <form className="chat-form" onSubmit={handleSubmit}>
          <input
            className="input"
            style={{ padding: '8px 12px', fontSize: '0.88rem' }}
            placeholder={
              channel === 'team' && !lobbyMode
                ? 'Takım arkadaşlarına gizli yaz...'
                : 'Herkese mesaj yaz (ör. heceleme iste)...'
            }
            maxLength={240}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn btn-sm btn-primary" type="submit" aria-label="Gönder">
            <Send size={15} />
          </button>
        </form>
      )}
    </div>
  );
}
