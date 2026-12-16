import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Cake,
  Flame,
  Music,
  Palette,
  Pause,
  Play,
  Snowflake,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  AmbientLevels,
  AppPersistedState,
  LocalTrack,
  RoomId,
  SavedMelody,
  TaskCategory,
  TreeOrnament,
} from './types';
import {
  getNextBirthdayCountdown,
  loadPersistedState,
  savePersistedState,
} from './utils/storage';
import { BUILTIN_SONGS } from './audio/songs';
import { soundEngine } from './audio/soundEngine';
import { WinterBackground } from './components/WinterBackground';
import { SanctuaryView } from './components/SanctuaryView';
import { MusicLoungeView } from './components/MusicLoungeView';
import { AtelierView } from './components/AtelierView';
import { MusicBoxView } from './components/MusicBoxView';
import { CelebrationView } from './components/CelebrationView';

const ROOMS: { id: RoomId; label: string; icon: React.ReactNode; keyNum: string }[] = [
  { id: 'sanctuary', label: '雪夜书房', icon: <BookOpen size={15} />, keyNum: '1' },
  { id: 'music', label: '音乐与白噪音', icon: <Music size={15} />, keyNum: '2' },
  { id: 'atelier', label: '霜花画室', icon: <Palette size={15} />, keyNum: '3' },
  { id: 'musicbox', label: '星光八音盒', icon: <Sparkles size={15} />, keyNum: '4' },
  { id: 'celebration', label: '12·24 诞辰树', icon: <Cake size={15} />, keyNum: '5' },
];

const ORNAMENT_COLORS = ['#f4b958', '#e06377', '#72d6b6', '#8ec5ff', '#d4b8ff'];

export const App: React.FC = () => {
  const [state, setState] = useState<AppPersistedState>(() => loadPersistedState());
  const [room, setRoom] = useState<RoomId>('sanctuary');
  const [countdown, setCountdown] = useState(() => getNextBirthdayCountdown());
  const [fireworkTrigger, setFireworkTrigger] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Focus timer state (persists across rooms)
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(25 * 60);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerLabel, setTimerLabel] = useState('论文精读 · 25m');

  // Music & Local audio state
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [activeSource, setActiveSource] = useState<'builtin' | 'local'>('builtin');
  const [builtinSongId, setBuiltinSongId] = useState<string | null>(BUILTIN_SONGS[0].id);
  const [builtinPlaying, setBuiltinPlaying] = useState(false);
  const [localTracks, setLocalTracks] = useState<LocalTrack[]>([]);
  const [localIndex, setLocalIndex] = useState(0);
  const [localPlaying, setLocalPlaying] = useState(false);
  const [localCurrentTime, setLocalCurrentTime] = useState(0);
  const [localDuration, setLocalDuration] = useState(0);
  const [masterVolume, setMasterVolume] = useState(() => soundEngine.getMasterVolume());

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const triggerFireworks = useCallback(() => {
    setFireworkTrigger((n) => n + 1);
  }, []);

  // Persist app state
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Live 1s countdown clock
  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getNextBirthdayCountdown()), 1000);
    return () => clearInterval(id);
  }, []);

  // Subscribe to SoundEngine built-in player state
  useEffect(() => {
    return soundEngine.subscribe(() => {
      setBuiltinSongId(soundEngine.getCurrentBuiltinSong()?.id ?? BUILTIN_SONGS[0].id);
      setBuiltinPlaying(soundEngine.getIsPlayingBuiltin());
      setMasterVolume(soundEngine.getMasterVolume());
    });
  }, []);

  // Complete a Focus Session -> award glowing Tree Ornament!
  const handleCompleteFocusSession = useCallback(() => {
    setTimerRunning(false);
    const mins = Math.max(1, Math.round(timerTotalSeconds / 60));
    const newOrnament: TreeOrnament = {
      id: `orn-focus-${Date.now()}`,
      kind: 'focus',
      title: `专注星 · ${timerLabel}`,
      note: `完成了 ${mins} 分钟的雪夜专注，点亮这颗星光挂件！`,
      color: ORNAMENT_COLORS[Math.floor(Math.random() * ORNAMENT_COLORS.length)],
      x: 0.34 + Math.random() * 0.32,
      y: 0.28 + Math.random() * 0.46,
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      sessions: [
        { id: `sess-${Date.now()}`, label: timerLabel, minutes: mins, completedAt: Date.now() },
        ...prev.sessions,
      ],
      ornaments: [...prev.ornaments, newOrnament],
    }));
    setTimerSecondsLeft(timerTotalSeconds);
    soundEngine.playFocusCompleteFanfare();
    triggerFireworks();
    notify(`✨ 专注完成！已为你的 12·24 圣诞树点亮一颗「${timerLabel}」星光挂件！`);
  }, [timerLabel, timerTotalSeconds, triggerFireworks, notify]);

  // Pomodoro tick effect
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          handleCompleteFocusSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, handleCompleteFocusSession]);

  // Room keyboard shortcuts (Alt+1..5)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const found = ROOMS.find((r) => r.keyNum === e.key);
      if (found) {
        e.preventDefault();
        setRoom(found.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Local audio controls
  const playLocalIndex = useCallback(
    (idx: number, tracksList: LocalTrack[] = localTracks) => {
      const track = tracksList[idx];
      const audio = audioElRef.current;
      if (!track || !audio) return;
      soundEngine.stopBuiltinSong();
      soundEngine.connectLocalAudio(audio);
      setActiveSource('local');
      setLocalIndex(idx);
      audio.src = track.url;
      audio
        .play()
        .then(() => setLocalPlaying(true))
        .catch(() => {});
    },
    [localTracks]
  );

  const handleAddLocalFiles = (files: FileList) => {
    const added: LocalTrack[] = Array.from(files).map((f, i) => ({
      id: `local-${Date.now()}-${i}`,
      name: f.name.replace(/\.[^/.]+$/, ''),
      url: URL.createObjectURL(f),
    }));
    const nextList = [...localTracks, ...added];
    setLocalTracks(nextList);
    notify(`已导入 ${added.length} 首本地歌曲！`);
    if (localTracks.length === 0 && added.length > 0) {
      playLocalIndex(0, nextList);
    }
  };

  const handleToggleLocalPlay = () => {
    const audio = audioElRef.current;
    if (!audio || localTracks.length === 0) return;
    soundEngine.stopBuiltinSong();
    soundEngine.connectLocalAudio(audio);
    setActiveSource('local');
    if (!audio.src && localTracks[localIndex]) {
      audio.src = localTracks[localIndex].url;
    }
    if (audio.paused) {
      audio.play().then(() => setLocalPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setLocalPlaying(false);
    }
  };

  const handlePlayBuiltin = (songId: string) => {
    const audio = audioElRef.current;
    if (audio && !audio.paused) {
      audio.pause();
      setLocalPlaying(false);
    }
    setActiveSource('builtin');
    soundEngine.toggleBuiltinSong(songId);
  };

  const handleToggleDockPlay = () => {
    if (activeSource === 'local' && localTracks.length > 0) {
      handleToggleLocalPlay();
    } else {
      handlePlayBuiltin(builtinSongId ?? BUILTIN_SONGS[0].id);
    }
  };

  const handleQuickScene = (scene: 'study' | 'rain' | 'birthday') => {
    if (scene === 'study') {
      const levels: AmbientLevels = {
        fireplace: 0.65,
        wind: 0.25,
        rain: 0,
        cafe: 0.15,
        clock: 0.2,
        chimes: 0.1,
      };
      setState((prev) => ({ ...prev, ambient: levels }));
      soundEngine.applyAmbientPreset(levels);
      handlePlayBuiltin('pine-lofi');
      notify('🔥 已开启「壁炉研读 + 雪落松林 Lo-Fi」模式');
    } else if (scene === 'rain') {
      const levels: AmbientLevels = {
        fireplace: 0.2,
        wind: 0.18,
        rain: 0.72,
        cafe: 0,
        clock: 0.35,
        chimes: 0,
      };
      setState((prev) => ({ ...prev, ambient: levels }));
      soundEngine.applyAmbientPreset(levels);
      handlePlayBuiltin('starlight-lullaby');
      notify('🌧️ 已开启「冬夜细雨 + 挂钟思考」模式');
    } else {
      const levels: AmbientLevels = {
        fireplace: 0.5,
        wind: 0.2,
        rain: 0,
        cafe: 0,
        clock: 0,
        chimes: 0.5,
      };
      setState((prev) => ({ ...prev, ambient: levels }));
      soundEngine.applyAmbientPreset(levels);
      const audio = audioElRef.current;
      if (audio && !audio.paused) {
        audio.pause();
        setLocalPlaying(false);
      }
      setActiveSource('builtin');
      soundEngine.playBirthdayCelebration();
      triggerFireworks();
      notify(`🎂 12·24 平安夜诞辰时刻已点亮！祝 ${state.birthdayName} 生日快乐！`);
    }
  };

  // Data mutation helpers
  const handleAddTask = (title: string, category: TaskCategory) => {
    setState((prev) => ({
      ...prev,
      tasks: [
        { id: `t-${Date.now()}`, title, category, done: false, createdAt: Date.now() },
        ...prev.tasks,
      ],
    }));
  };

  const handleToggleTask = (id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== id) return t;
        const nextDone = !t.done;
        if (nextDone) soundEngine.playTaskChime();
        return { ...t, done: nextDone, completedAt: nextDone ? Date.now() : undefined };
      }),
    }));
  };

  const handleDeleteTask = (id: string) => {
    setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
  };

  const handleHangPaintingOnTree = (title: string, imageDataUrl: string, color: string) => {
    const newOrn: TreeOrnament = {
      id: `orn-paint-${Date.now()}`,
      kind: 'painting',
      title,
      note: '在霜花与星光画室亲手绘制并装框挂上 12·24 圣诞树的专属小画！',
      color,
      x: 0.34 + Math.random() * 0.32,
      y: 0.32 + Math.random() * 0.42,
      imageDataUrl,
      createdAt: Date.now(),
    };
    setState((prev) => ({ ...prev, ornaments: [...prev.ornaments, newOrn] }));
    soundEngine.playTaskChime();
    triggerFireworks();
    notify('🎄 画作已装框挂上 12·24 圣诞树！去「诞辰树」页面看看吧');
  };

  const handleAddWish = (text: string) => {
    const year = new Date().getFullYear();
    const newOrn: TreeOrnament = {
      id: `orn-wish-${Date.now()}`,
      kind: 'wish',
      title: `${year}·12·24 生日愿望`,
      note: text,
      color: '#f4b958',
      x: 0.36 + Math.random() * 0.28,
      y: 0.26 + Math.random() * 0.44,
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      wishes: [{ id: `wish-${Date.now()}`, text, year, createdAt: Date.now() }, ...prev.wishes],
      ornaments: [...prev.ornaments, newOrn],
    }));
    soundEngine.playTaskChime();
    notify('✨ 生日愿望已封存，并在圣诞树上点亮了一枚金球！');
  };

  const handleAddCustomOrnament = (x: number, y: number, title: string) => {
    const orn: TreeOrnament = {
      id: `orn-custom-${Date.now()}`,
      kind: 'wish',
      title,
      note: '亲手挂在 12·24 平安夜圣诞树上的纪念挂件。',
      color: ORNAMENT_COLORS[Math.floor(Math.random() * ORNAMENT_COLORS.length)],
      x,
      y,
      createdAt: Date.now(),
    };
    setState((prev) => ({ ...prev, ornaments: [...prev.ornaments, orn] }));
    soundEngine.playTaskChime();
    notify(`🎄 已挂上挂件「${title}」`);
  };

  const handleRecordGameScore = useCallback((score: number) => {
    setState((prev) => {
      const nextHigh = Math.max(prev.highScore, score);
      let nextOrns = prev.ornaments;
      if (score >= 150) {
        nextOrns = [
          ...prev.ornaments,
          {
            id: `orn-game-${Date.now()}`,
            kind: 'game',
            title: `星光奖杯 · ${score} 分`,
            note: `在「星光接雪球」小游戏中斩获 ${score} 分解锁的金色纪念挂件！`,
            color: '#ffe399',
            x: 0.34 + Math.random() * 0.32,
            y: 0.3 + Math.random() * 0.44,
            createdAt: Date.now(),
          },
        ];
      }
      return { ...prev, highScore: nextHigh, ornaments: nextOrns };
    });
  }, []);

  const handleSaveMelody = (mel: SavedMelody) => {
    setState((prev) => ({ ...prev, savedMelodies: [mel, ...prev.savedMelodies] }));
    soundEngine.playTaskChime();
    notify(`🎵 已收藏原创旋律「${mel.name}」`);
  };

  const handleDeleteMelody = (id: string) => {
    setState((prev) => ({
      ...prev,
      savedMelodies: prev.savedMelodies.filter((m) => m.id !== id),
    }));
  };

  const isAnyMusicPlaying = activeSource === 'local' ? localPlaying : builtinPlaying;
  const nowPlayingLabel =
    activeSource === 'local' && localTracks[localIndex]
      ? `本地 · ${localTracks[localIndex].name}`
      : BUILTIN_SONGS.find((s) => s.id === builtinSongId)?.title ?? BUILTIN_SONGS[0].title;

  return (
    <>
      <WinterBackground snowIntensity={state.snowIntensity} fireworkTrigger={fireworkTrigger} />

      {/* Hidden HTML5 Audio element for Local Music Files */}
      <audio
        ref={audioElRef}
        onTimeUpdate={(e) => setLocalCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setLocalDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          if (localTracks.length > 0) {
            playLocalIndex((localIndex + 1) % localTracks.length);
          } else {
            setLocalPlaying(false);
          }
        }}
      />

      <div className="app-shell">
        {/* TOP BAR */}
        <header className="top-bar">
          <div className="brand-cluster">
            <div className="brand-emblem">
              <img src="./icon.svg" alt="Eve1224" style={{ width: 34, height: 34 }} />
            </div>
            <div>
              <div className="brand-title">Eve1224 Atelier</div>
              <div className="brand-sub">平安夜诞辰雪境工坊 · 科研 · 听歌 · 绘画 · 12·24</div>
            </div>
          </div>

          <nav className="nav-pills no-drag">
            {ROOMS.map((r) => (
              <button
                key={r.id}
                className={`nav-pill ${room === r.id ? 'active' : ''}`}
                onClick={() => setRoom(r.id)}
                title={`${r.label} (Alt+${r.keyNum})`}
              >
                {r.icon}
                <span>{r.label}</span>
              </button>
            ))}
          </nav>

          <div className="top-actions no-drag">
            <button
              className="countdown-chip"
              onClick={() => {
                setRoom('celebration');
                triggerFireworks();
              }}
              title="前往 12·24 平安夜生日庆典房间"
            >
              <span>🎄🎂</span>
              {countdown.isToday ? (
                <span className="mono">今天是 12·24 生日快乐!</span>
              ) : (
                <span>
                  距 12·24 还有 <span className="mono">{countdown.days}天 {String(countdown.hours).padStart(2, '0')}:{String(countdown.minutes).padStart(2, '0')}</span>
                </span>
              )}
            </button>

            <button
              className="btn btn-icon"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  snowIntensity: prev.snowIntensity > 0.8 ? 0.3 : prev.snowIntensity > 0.2 ? 0 : 0.85,
                }))
              }
              title={`切换飘雪强度（当前 ${Math.round(state.snowIntensity * 100)}%）`}
            >
              <Snowflake size={16} color={state.snowIntensity > 0 ? '#9fd4ff' : '#6b7b95'} />
            </button>
          </div>
        </header>

        {/* TOAST */}
        {toast && <div className="toast-banner">{toast}</div>}

        {/* MAIN ACTIVE ROOM */}
        <main className="main-stage">
          {room === 'sanctuary' && (
            <SanctuaryView
              timerSecondsLeft={timerSecondsLeft}
              timerTotalSeconds={timerTotalSeconds}
              timerRunning={timerRunning}
              timerLabel={timerLabel}
              onSetTimerPreset={(mins, label) => {
                setTimerRunning(false);
                setTimerTotalSeconds(mins * 60);
                setTimerSecondsLeft(mins * 60);
                setTimerLabel(label);
              }}
              onToggleTimer={() => {
                soundEngine.ensureContext();
                setTimerRunning((r) => !r);
              }}
              onResetTimer={() => {
                setTimerRunning(false);
                setTimerSecondsLeft(timerTotalSeconds);
              }}
              onSetTimerLabel={setTimerLabel}
              onCompleteTimerNow={handleCompleteFocusSession}
              tasks={state.tasks}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              notes={state.notes}
              onChangeNotes={(notes) => setState((prev) => ({ ...prev, notes }))}
              sessions={state.sessions}
              countdown={countdown}
              birthdayName={state.birthdayName}
              onChangeBirthdayName={(birthdayName) => setState((prev) => ({ ...prev, birthdayName }))}
              onTriggerCelebration={() => handleQuickScene('birthday')}
              onQuickScene={handleQuickScene}
              onNotify={notify}
            />
          )}

          {room === 'music' && (
            <MusicLoungeView
              activeSource={activeSource}
              builtinSongId={builtinSongId}
              builtinPlaying={builtinPlaying}
              onPlayBuiltin={handlePlayBuiltin}
              localTracks={localTracks}
              localIndex={localIndex}
              localPlaying={localPlaying}
              localCurrentTime={localCurrentTime}
              localDuration={localDuration}
              onAddLocalFiles={handleAddLocalFiles}
              onSelectLocalTrack={(idx) => playLocalIndex(idx)}
              onToggleLocalPlay={handleToggleLocalPlay}
              onNextLocal={() => {
                if (localTracks.length > 0) playLocalIndex((localIndex + 1) % localTracks.length);
              }}
              onPrevLocal={() => {
                if (localTracks.length > 0)
                  playLocalIndex((localIndex - 1 + localTracks.length) % localTracks.length);
              }}
              onSeekLocal={(sec) => {
                if (audioElRef.current) audioElRef.current.currentTime = sec;
              }}
              onRemoveLocalTrack={(idx) => {
                const next = localTracks.filter((_, i) => i !== idx);
                setLocalTracks(next);
                if (idx === localIndex) {
                  audioElRef.current?.pause();
                  setLocalPlaying(false);
                  setLocalIndex(0);
                }
              }}
              ambient={state.ambient}
              onChangeAmbient={(key, val) => {
                setState((prev) => ({ ...prev, ambient: { ...prev.ambient, [key]: val } }));
                soundEngine.setAmbientLevel(key, val);
              }}
              onApplyAmbientPreset={(levels, label) => {
                setState((prev) => ({ ...prev, ambient: levels }));
                soundEngine.applyAmbientPreset(levels);
                notify(`环境音已切换：${label}`);
              }}
              masterVolume={masterVolume}
              onChangeMasterVolume={(v) => soundEngine.setMasterVolume(v)}
            />
          )}

          {room === 'atelier' && (
            <AtelierView
              birthdayName={state.birthdayName}
              onHangOnTree={handleHangPaintingOnTree}
              onNotify={notify}
            />
          )}

          {room === 'musicbox' && (
            <MusicBoxView
              savedMelodies={state.savedMelodies}
              onSaveMelody={handleSaveMelody}
              onDeleteMelody={handleDeleteMelody}
              onNotify={notify}
            />
          )}

          {room === 'celebration' && (
            <CelebrationView
              birthdayName={state.birthdayName}
              ornaments={state.ornaments}
              wishes={state.wishes}
              highScore={state.highScore}
              onAddWish={handleAddWish}
              onAddCustomOrnament={handleAddCustomOrnament}
              onRecordGameScore={handleRecordGameScore}
              onTriggerFireworks={triggerFireworks}
              onNotify={notify}
            />
          )}
        </main>

        {/* PERSISTENT FLOATING MINI-PLAYER & FOCUS DOCK */}
        <div className="mini-dock">
          <button
            className={`btn btn-icon ${isAnyMusicPlaying ? 'btn-gold' : ''}`}
            onClick={handleToggleDockPlay}
            title={isAnyMusicPlaying ? '暂停音乐' : '播放音乐'}
          >
            {isAnyMusicPlaying ? <Pause size={15} /> : <Play size={15} />}
          </button>

          <div
            onClick={() => setRoom('music')}
            style={{ cursor: 'pointer', maxWidth: 220, overflow: 'hidden' }}
            title="点击打开音乐与白噪音混音台"
          >
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                color: 'var(--gold-light)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {nowPlayingLabel}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
              {isAnyMusicPlaying ? '正在冬夜大厅中演奏...' : '点击播放平安夜八音盒'}
            </div>
          </div>

          <div className="dock-divider" />

          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Volume2 size={14} color="#b6c2d4" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={masterVolume}
              onChange={(e) => soundEngine.setMasterVolume(Number(e.target.value))}
              style={{ width: 72 }}
            />
          </div>

          {timerRunning && (
            <>
              <div className="dock-divider" />
              <button
                className="btn btn-sm"
                onClick={() => setRoom('sanctuary')}
                style={{
                  borderColor: 'rgba(244, 185, 88, 0.45)',
                  background: 'rgba(244, 185, 88, 0.14)',
                  color: 'var(--gold-light)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                <Flame size={13} />
                {String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0')}:
                {String(timerSecondsLeft % 60).padStart(2, '0')}
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default App;
