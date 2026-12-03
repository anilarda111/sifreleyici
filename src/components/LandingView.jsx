import React, { useState, useEffect } from 'react';
import { Sparkles, PlusCircle, LogIn, BookOpen, Lock, Users, Zap } from 'lucide-react';

const AVATARS = [
  '🦊', '🐙', '🦉', '🦁', '🐼', '🐸', '🦄', '🐝',
  '🦋', '🦖', '🐧', '🐳', '🦩', '🐯', '🐨', '🦝',
];

export default function LandingView({ onCreateRoom, onJoinRoom, onOpenRules, busy }) {
  const [name, setName] = useState(() => localStorage.getItem('sifreleyici_name') || '');
  const [avatar, setAvatar] = useState(() => localStorage.getItem('sifreleyici_avatar') || '🦊');
  const [roomCode, setRoomCode] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room');
    if (inviteCode) {
      setRoomCode(inviteCode.trim().toUpperCase().slice(0, 6));
    }
  }, []);

  const handleNameChange = (val) => {
    setName(val);
    localStorage.setItem('sifreleyici_name', val);
  };

  const handleAvatarChange = (emo) => {
    setAvatar(emo);
    localStorage.setItem('sifreleyici_avatar', emo);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    onCreateRoom({ name, avatar });
  };

  const handleJoin = (e) => {
    e.preventDefault();
    onJoinRoom({ roomCode, name, avatar });
  };

  return (
    <div className="landing-wrap">
      <div className="hero-banner">
        <div className="logo-pill">
          <span style={{ fontSize: '2.1rem' }}>🔐</span>
          <span className="logo-title">ŞİFRELEYİCİ</span>
        </div>
        <p className="hero-subtitle">
          İpuçlarını zekice kur, kendi takımına gizli kodu ilet, rakibin şifresini havada kap!
          Arkadaşlarınla tarayıcıdan anında oynanabilen çok oyunculu iletişim ve çıkarım oyunu.
        </p>
        <div className="hero-pills">
          <span className="badge badge-violet"><Users size={14} /> 3–8 Oyuncu</span>
          <span className="badge badge-mint"><Lock size={14} /> 650+ Türkçe Kelime</span>
          <span className="badge badge-pink"><Zap size={14} /> Canlı 30sn Kum Saati</span>
          <button className="btn btn-sm btn-yellow" onClick={onOpenRules} type="button">
            <BookOpen size={15} /> Kuralları Oku
          </button>
        </div>
      </div>

      {/* Oyuncu Profili */}
      <div className="card profile-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 240px' }}>
            <label style={{ display: 'block', fontWeight: 800, marginBottom: 6, fontSize: '0.95rem' }}>
              👤 Ajan Adın
            </label>
            <input
              className="input"
              placeholder="Örn: Deniz, Mert, Zeynep..."
              maxLength={20}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </div>
          <div style={{ flex: '1.5 1 320px' }}>
            <label style={{ display: 'block', fontWeight: 800, marginBottom: 2, fontSize: '0.95rem' }}>
              🎭 Avatarını Seç
            </label>
            <div className="avatar-grid">
              {AVATARS.map((emo) => (
                <button
                  key={emo}
                  type="button"
                  className={`avatar-btn ${avatar === emo ? 'selected' : ''}`}
                  onClick={() => handleAvatarChange(emo)}
                >
                  {emo}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Oda Oluştur / Odaya Katıl */}
      <div className="landing-grid">
        <form className="card action-card-create" onSubmit={handleCreate}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Sparkles size={24} color="#6C5CE7" />
            <h2 style={{ fontSize: '1.4rem' }}>Yeni Oda Kur</h2>
          </div>
          <p style={{ color: 'var(--ink-soft)', fontSize: '0.92rem', marginBottom: 18 }}>
            Özel bir oyun odası aç, davet linkini arkadaşlarına gönder ve takımları belirle!
          </p>
          <button className="btn btn-primary" style={{ width: '100%', padding: '14px' }} disabled={busy}>
            <PlusCircle size={20} /> {busy ? 'Oluşturuluyor...' : 'Oda Oluştur ve Başla'}
          </button>
        </form>

        <form className="card action-card-join" onSubmit={handleJoin}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <LogIn size={24} color="#047857" />
            <h2 style={{ fontSize: '1.4rem' }}>Odaya Katıl</h2>
          </div>
          <p style={{ color: 'var(--ink-soft)', fontSize: '0.92rem', marginBottom: 12 }}>
            Arkadaşının paylaştığı 4 haneli oda kodunu girerek hemen masaya otur (devam eden oyundan düştüysen aynı adınla kaldığın yerden devam edebilirsin):
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              className="input input-code"
              placeholder="KOD4"
              maxLength={6}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            />
            <button className="btn btn-mint" style={{ whiteSpace: 'nowrap' }} disabled={busy}>
              Katıl →
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
