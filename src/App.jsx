import React, { useState, useEffect, useCallback } from 'react';
import { Volume2, VolumeX, BookOpen, LogOut, Copy, Wifi, WifiOff } from 'lucide-react';
import { socket, saveSession, loadSession, clearSession, emitAck } from './utils/socket.js';
import { soundManager } from './utils/sounds.js';
import LandingView from './components/LandingView.jsx';
import LobbyView from './components/LobbyView.jsx';
import GameView from './components/GameView.jsx';
import RulesModal from './components/RulesModal.jsx';

export default function App() {
  const [roomState, setRoomState] = useState(null);
  const [connected, setConnected] = useState(socket.connected);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(soundManager.muted);
  const [showRules, setShowRules] = useState(false);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Socket event dinleyicileri + otomatik oturum geri yükleme
  useEffect(() => {
    const tryReconnect = async () => {
      const saved = loadSession();
      if (!saved?.roomCode || !saved?.token) return;
      const res = await emitAck('reconnect_room', {
        roomCode: saved.roomCode,
        token: saved.token,
      });
      if (res.ok && res.state) {
        setRoomState(res.state);
      } else {
        clearSession();
      }
    };

    const onConnect = () => {
      setConnected(true);
      tryReconnect();
    };
    const onDisconnect = () => setConnected(false);
    const onRoomState = (nextState) => setRoomState(nextState);
    const onSoundCue = (cue) => soundManager.play(cue);
    const onKicked = ({ message }) => {
      clearSession();
      setRoomState(null);
      addToast(message || 'Odadan çıkarıldınız.', 'error');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room_state', onRoomState);
    socket.on('sound_cue', onSoundCue);
    socket.on('kicked', onKicked);

    if (socket.connected) {
      tryReconnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room_state', onRoomState);
      socket.off('sound_cue', onSoundCue);
      socket.off('kicked', onKicked);
    };
  }, [addToast]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundManager.setMuted(next);
    if (!next) soundManager.play('click');
  };

  const handleCreateRoom = async ({ name, avatar }) => {
    if (!name.trim()) {
      addToast('Lütfen önce bir ajan adı yazın!', 'error');
      return;
    }
    setBusy(true);
    const res = await emitAck('create_room', { name, avatar });
    setBusy(false);
    if (res.error) {
      addToast(res.error, 'error');
      return;
    }
    saveSession(res.roomCode, res.token, name);
    setRoomState(res.state);
    soundManager.play('join');
    // URL'ye oda kodunu ekle (temiz görünüm)
    window.history.replaceState(null, '', `?room=${res.roomCode}`);
  };

  const handleJoinRoom = async ({ roomCode, name, avatar }) => {
    if (!name.trim()) {
      addToast('Lütfen önce bir ajan adı yazın!', 'error');
      return;
    }
    if (!roomCode.trim()) {
      addToast('Lütfen 4 haneli oda kodunu girin!', 'error');
      return;
    }
    setBusy(true);
    const res = await emitAck('join_room', { roomCode, name, avatar });
    setBusy(false);
    if (res.error) {
      addToast(res.error, 'error');
      return;
    }
    saveSession(res.roomCode, res.token, name);
    setRoomState(res.state);
    soundManager.play('join');
    window.history.replaceState(null, '', `?room=${res.roomCode}`);
  };

  const handleLeaveRoom = async () => {
    await emitAck('leave_room');
    clearSession();
    setRoomState(null);
    window.history.replaceState(null, '', window.location.pathname);
  };

  const handleSwitchTeam = async (team, targetPlayerId) => {
    const res = await emitAck('switch_team', { team, targetPlayerId });
    if (res.error) addToast(res.error, 'error');
  };

  const handleUpdateLobby = async (patch) => {
    const res = await emitAck('update_lobby', patch);
    if (res.error) addToast(res.error, 'error');
  };

  const handleShuffleTeams = async () => {
    const res = await emitAck('shuffle_teams');
    if (res.error) addToast(res.error, 'error');
  };

  const handleKickPlayer = async (targetPlayerId) => {
    const res = await emitAck('kick_player', { targetPlayerId });
    if (res.error) addToast(res.error, 'error');
  };

  const handleStartGame = async () => {
    const res = await emitAck('start_game');
    if (res.error) addToast(res.error, 'error');
  };

  const handleDraftClues = (clues) => {
    socket.emit('draft_clues', { clues });
  };

  const handleSubmitClues = async (clues) => {
    const res = await emitAck('submit_clues', { clues });
    if (res.error) addToast(res.error, 'error');
  };

  const handleDraftGuess = (guess) => {
    socket.emit('draft_guess', { guess });
  };

  const handleSubmitGuess = async (guess) => {
    const res = await emitAck('submit_guess', { guess });
    if (res.error) addToast(res.error, 'error');
  };

  const handleReadyNext = async (forceByHost) => {
    const res = await emitAck('ready_next', { forceByHost });
    if (res.error) addToast(res.error, 'error');
  };

  const handleDraftTiebreaker = (words) => {
    socket.emit('draft_tiebreaker', { words });
  };

  const handleSubmitTiebreaker = async (words) => {
    const res = await emitAck('submit_tiebreaker', { words });
    if (res.error) addToast(res.error, 'error');
  };

  const handleSendChat = async (channel, text) => {
    const res = await emitAck('send_chat', { channel, text });
    if (res.error) {
      addToast(res.error, 'error');
      return false;
    }
    return true;
  };

  const handlePlayAgain = async (returnToLobby) => {
    const res = await emitAck('play_again', { returnToLobby });
    if (res.error) addToast(res.error, 'error');
  };

  const copyRoomCode = async () => {
    if (!roomState?.code) return;
    try {
      await navigator.clipboard.writeText(roomState.code);
      addToast(`Oda kodu (${roomState.code}) kopyalandı!`, 'success');
    } catch {
      addToast('Kopyalanamadı.', 'error');
    }
  };

  return (
    <div>
      {/* Toast Bildirimleri */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>

      {/* Üst Çubuk (Oda içindeyken görünür) */}
      {roomState && (
        <header className="topbar">
          <div className="topbar-brand">
            <span className="topbar-logo">🔐 ŞİFRELEYİCİ</span>
            <button className="btn btn-sm" onClick={copyRoomCode} title="Oda kodunu kopyala">
              <Copy size={13} /> <span className="font-mono">{roomState.code}</span>
            </button>
            <span
              className={`badge ${connected ? 'badge-mint' : 'badge-pink'}`}
              title={connected ? 'Sunucuya bağlı' : 'Bağlantı koptu, yeniden bağlanılıyor...'}
            >
              {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
              {connected ? 'Canlı' : 'Bağlanıyor...'}
            </span>
          </div>

          <div className="topbar-actions">
            <span className="badge badge-violet">
              {roomState.me?.avatar} {roomState.me?.name}
            </span>
            <button className="btn btn-sm btn-yellow" onClick={() => setShowRules(true)}>
              <BookOpen size={15} /> Kurallar
            </button>
            <button className="btn btn-sm btn-icon" onClick={toggleMute} title={muted ? 'Sesi Aç' : 'Sesi Kapat'}>
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button className="btn btn-sm btn-danger" onClick={handleLeaveRoom} title="Odadan Çık">
              <LogOut size={15} /> Çık
            </button>
          </div>
        </header>
      )}

      {/* Ana Görünüm */}
      {!roomState ? (
        <LandingView
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onOpenRules={() => setShowRules(true)}
          busy={busy}
        />
      ) : roomState.phase === 'lobby' ? (
        <LobbyView
          state={roomState}
          onSwitchTeam={handleSwitchTeam}
          onUpdateLobby={handleUpdateLobby}
          onShuffleTeams={handleShuffleTeams}
          onKickPlayer={handleKickPlayer}
          onStartGame={handleStartGame}
          onSendChat={handleSendChat}
          onNotify={addToast}
        />
      ) : (
        <GameView
          state={roomState}
          onDraftClues={handleDraftClues}
          onSubmitClues={handleSubmitClues}
          onDraftGuess={handleDraftGuess}
          onSubmitGuess={handleSubmitGuess}
          onReadyNext={handleReadyNext}
          onDraftTiebreaker={handleDraftTiebreaker}
          onSubmitTiebreaker={handleSubmitTiebreaker}
          onSendChat={handleSendChat}
          onPlayAgain={handlePlayAgain}
        />
      )}

      {/* Kural Kitabı Modalı */}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
