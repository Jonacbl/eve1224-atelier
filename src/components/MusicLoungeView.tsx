import React, { useEffect, useRef } from 'react';
import {
  Disc3,
  FolderOpen,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
  Volume2,
  Flame,
  Wind,
  CloudRain,
  Coffee,
  Clock,
  Sparkles,
} from 'lucide-react';
import { AmbientLevels, LocalTrack } from '../types';
import { BUILTIN_SONGS } from '../audio/songs';
import { soundEngine } from '../audio/soundEngine';

interface MusicLoungeViewProps {
  activeSource: 'builtin' | 'local';
  builtinSongId: string | null;
  builtinPlaying: boolean;
  onPlayBuiltin: (songId: string) => void;

  // Local player state lifted to App so music persists across tabs
  localTracks: LocalTrack[];
  localIndex: number;
  localPlaying: boolean;
  localCurrentTime: number;
  localDuration: number;
  onAddLocalFiles: (files: FileList) => void;
  onSelectLocalTrack: (idx: number) => void;
  onToggleLocalPlay: () => void;
  onNextLocal: () => void;
  onPrevLocal: () => void;
  onSeekLocal: (sec: number) => void;
  onRemoveLocalTrack: (idx: number) => void;

  // Ambient Mixer
  ambient: AmbientLevels;
  onChangeAmbient: (key: keyof AmbientLevels, value: number) => void;
  onApplyAmbientPreset: (levels: AmbientLevels, label: string) => void;
  masterVolume: number;
  onChangeMasterVolume: (vol: number) => void;
}

const AMBIENT_CHANNELS: {
  key: keyof AmbientLevels;
  name: string;
  desc: string;
  icon: React.ReactNode;
  accent: string;
}[] = [
  { key: 'fireplace', name: '壁炉柴火', desc: '温暖木柴噼啪声', icon: <Flame size={16} />, accent: '#f4b958' },
  { key: 'wind', name: '窗外冬风', desc: '松林掠过的轻风', icon: <Wind size={16} />, accent: '#9fd4ff' },
  { key: 'rain', name: '冬夜细雨', desc: '柔和窗檐雨滴', icon: <CloudRain size={16} />, accent: '#72d6b6' },
  { key: 'cafe', name: '书吧暖意', desc: '轻柔环境共鸣', icon: <Coffee size={16} />, accent: '#e09d72' },
  { key: 'clock', name: '老式挂钟', desc: '规律专注滴答声', icon: <Clock size={16} />, accent: '#d8c3ff' },
  { key: 'chimes', name: '冰雪风铃', desc: '五声清脆铃响', icon: <Sparkles size={16} />, accent: '#ff9eb5' },
];

const AMBIENT_PRESETS: { name: string; levels: AmbientLevels }[] = [
  {
    name: '🔥 壁炉研读',
    levels: { fireplace: 0.7, wind: 0.25, rain: 0, cafe: 0.15, clock: 0.25, chimes: 0.1 },
  },
  {
    name: '🌧️ 雨夜写代码',
    levels: { fireplace: 0.25, wind: 0.2, rain: 0.72, cafe: 0, clock: 0.3, chimes: 0 },
  },
  {
    name: '❄️ 平安夜初雪',
    levels: { fireplace: 0.45, wind: 0.4, rain: 0, cafe: 0, clock: 0, chimes: 0.58 },
  },
  {
    name: '🔇 全部静音',
    levels: { fireplace: 0, wind: 0, rain: 0, cafe: 0, clock: 0, chimes: 0 },
  },
];

function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MusicLoungeView: React.FC<MusicLoungeViewProps> = ({
  activeSource,
  builtinSongId,
  builtinPlaying,
  onPlayBuiltin,
  localTracks,
  localIndex,
  localPlaying,
  localCurrentTime,
  localDuration,
  onAddLocalFiles,
  onSelectLocalTrack,
  onToggleLocalPlay,
  onNextLocal,
  onPrevLocal,
  onSeekLocal,
  onRemoveLocalTrack,
  ambient,
  onChangeAmbient,
  onApplyAmbientPreset,
  masterVolume,
  onChangeMasterVolume,
}) => {
  const vizCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Real-Time Snowglobe & Aurora Spectrum Audio Visualizer
  useEffect(() => {
    const canvas = vizCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let phase = 0;

    const draw = () => {
      phase += 0.025;
      const w = canvas.width;
      const h = canvas.height;
      const freq = soundEngine.getFrequencyData();

      ctx.clearRect(0, 0, w, h);

      // Subtle snowglobe radial glow
      const bg = ctx.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.48);
      bg.addColorStop(0, 'rgba(244, 185, 88, 0.14)');
      bg.addColorStop(0.55, 'rgba(76, 163, 130, 0.08)');
      bg.addColorStop(1, 'rgba(8, 16, 30, 0.1)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Symmetric Aurora Bar Spectrum
      const bars = 44;
      const barWidth = (w - 48) / bars;
      const midY = h * 0.64;

      for (let i = 0; i < bars; i++) {
        const mirrorIdx = Math.abs(i - bars / 2);
        const bin = Math.min(freq.length - 1, Math.floor(mirrorIdx * 1.9));
        const raw = freq[bin] / 255;
        // Gentle idle breathing wave when quiet
        const idle = 0.08 + Math.sin(phase * 1.5 + i * 0.28) * 0.035;
        const val = Math.max(idle, raw);
        const barH = val * (h * 0.54);

        const x = 24 + i * barWidth;
        const grad = ctx.createLinearGradient(0, midY - barH, 0, midY + barH * 0.35);
        grad.addColorStop(0, '#ffe6a3');
        grad.addColorStop(0.45, i % 3 === 0 ? '#e06377' : '#f4b958');
        grad.addColorStop(1, 'rgba(76, 163, 130, 0.25)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x + 2, midY - barH, Math.max(3, barWidth - 4), barH + barH * 0.28, 4);
        ctx.fill();

        // Sparkle tip
        if (raw > 0.28) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x + barWidth / 2, midY - barH - 5, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Baseline horizon glow
      ctx.strokeStyle = 'rgba(244, 185, 88, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(20, midY);
      ctx.lineTo(w - 20, midY);
      ctx.stroke();

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, []);

  const currentLocalTrack = localTracks[localIndex] ?? null;

  return (
    <div className="grid-music">
      {/* LEFT: Audio Visualizer + Built-in Music Box + Local Song Player */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Visualizer & Active Playback Banner */}
        <section className="glass-panel warm">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div>
              <h2 className="section-heading">
                <Disc3 size={20} color="#f4b958" />
                雪夜黑胶与八音盒播放器
              </h2>
              <p className="section-sub">支持导入本地 MP3 / FLAC / WAV / OGG 歌单，实时驱动极光频谱</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Volume2 size={15} color="#f4b958" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={masterVolume}
                onChange={(e) => onChangeMasterVolume(Number(e.target.value))}
                style={{ width: 92 }}
                title="主音量"
              />
            </div>
          </div>

          <canvas
            ref={vizCanvasRef}
            width={680}
            height={165}
            style={{
              width: '100%',
              height: 155,
              borderRadius: 14,
              border: '1px solid var(--border-soft)',
              background: 'rgba(6, 12, 24, 0.55)',
            }}
          />

          {/* Local Audio File Player Deck */}
          <div
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 14,
              background: 'rgba(8, 16, 30, 0.65)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, color: 'var(--gold)', letterSpacing: '0.05em' }}>
                  本地音乐歌单 ({localTracks.length} 首)
                </div>
                <div
                  style={{
                    fontSize: 14.5,
                    fontWeight: 600,
                    color: 'var(--snow)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    marginTop: 2,
                  }}
                >
                  {currentLocalTrack ? currentLocalTrack.name : '点击右侧导入你电脑里的歌曲 (.mp3 / .flac / .wav)'}
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onAddLocalFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
              <button className="btn btn-gold btn-sm" onClick={() => fileInputRef.current?.click()}>
                <FolderOpen size={14} />
                导入本地歌曲
              </button>
            </div>

            {currentLocalTrack && (
              <div style={{ marginTop: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {fmtTime(localCurrentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, localDuration)}
                    value={Math.min(localCurrentTime, localDuration || 1)}
                    onChange={(e) => onSeekLocal(Number(e.target.value))}
                    style={{ flex: 1 }}
                  />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {fmtTime(localDuration)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 10 }}>
                  <button className="btn btn-icon" onClick={onPrevLocal} title="上一首">
                    <SkipBack size={15} />
                  </button>
                  <button className="btn btn-gold" onClick={onToggleLocalPlay} style={{ minWidth: 108 }}>
                    {localPlaying && activeSource === 'local' ? <Pause size={15} /> : <Play size={15} />}
                    {localPlaying && activeSource === 'local' ? '暂停' : '播放本地'}
                  </button>
                  <button className="btn btn-icon" onClick={onNextLocal} title="下一首">
                    <SkipForward size={15} />
                  </button>
                </div>
              </div>
            )}

            {localTracks.length > 0 && (
              <div
                style={{
                  marginTop: 12,
                  maxHeight: 130,
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                {localTracks.map((t, idx) => (
                  <div
                    key={t.id}
                    onClick={() => onSelectLocalTrack(idx)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      borderRadius: 9,
                      cursor: 'pointer',
                      background:
                        idx === localIndex && activeSource === 'local'
                          ? 'rgba(244, 185, 88, 0.16)'
                          : 'rgba(255, 255, 255, 0.03)',
                      border:
                        idx === localIndex && activeSource === 'local'
                          ? '1px solid rgba(244, 185, 88, 0.45)'
                          : '1px solid transparent',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12.5,
                        color: idx === localIndex ? 'var(--gold-light)' : 'var(--text-main)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {idx + 1}. {t.name}
                    </span>
                    <button
                      className="btn btn-ghost btn-icon"
                      style={{ width: 24, height: 24 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveLocalTrack(idx);
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Built-in Handcrafted Web Audio Music Box Songs */}
        <section className="glass-panel">
          <h3 className="section-heading" style={{ fontSize: 19, marginBottom: 4 }}>
            <Music2 size={18} color="#f4b958" />
            内置平安夜与诞辰八音盒曲库（离线零流量即点即听）
          </h3>
          <p className="section-sub" style={{ marginBottom: 12 }}>
            纯 Web Audio 实时物理合成八音盒、柔和钢琴与冰雪竖琴，带冬夜大厅混响
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {BUILTIN_SONGS.map((song) => {
              const isCurrent = activeSource === 'builtin' && builtinSongId === song.id;
              const isPlayingThis = isCurrent && builtinPlaying;
              return (
                <div
                  key={song.id}
                  onClick={() => onPlayBuiltin(song.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 14px',
                    borderRadius: 14,
                    cursor: 'pointer',
                    background: isCurrent ? 'rgba(244, 185, 88, 0.14)' : 'var(--bg-card)',
                    border: isCurrent
                      ? '1px solid rgba(244, 185, 88, 0.55)'
                      : '1px solid var(--border-soft)',
                    transition: 'all 0.18s ease',
                  }}
                >
                  <button
                    className={`btn btn-icon ${isPlayingThis ? 'btn-gold' : ''}`}
                    style={{ flexShrink: 0 }}
                  >
                    {isPlayingThis ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: isCurrent ? 'var(--gold-light)' : 'var(--snow)' }}>
                      {song.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {song.subtitle}
                    </div>
                  </div>
                  <span className={`badge ${song.id === 'eve-birthday' ? 'badge-berry' : 'badge-pine'}`}>
                    {song.mood}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* RIGHT: 6-Channel Procedural Ambient Soundscape Mixer */}
      <section className="glass-panel warm" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <h2 className="section-heading">
            <Sliders size={20} color="#f4b958" />
            冬夜环境音与白噪音混音台
          </h2>
          <p className="section-sub">
            6 路实时合成自然氛围音，可与本地歌单或八音盒自由叠加，科研专注绝配
          </p>
        </div>

        {/* Presets */}
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {AMBIENT_PRESETS.map((p) => (
            <button
              key={p.name}
              className="btn btn-sm"
              onClick={() => onApplyAmbientPreset(p.levels, p.name)}
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* 6 Faders */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
          {AMBIENT_CHANNELS.map((ch) => {
            const val = ambient[ch.key];
            return (
              <div
                key={ch.key}
                style={{
                  padding: '13px 15px',
                  borderRadius: 15,
                  background: val > 0.02 ? 'rgba(24, 42, 68, 0.72)' : 'var(--bg-card)',
                  border:
                    val > 0.02
                      ? `1px solid ${ch.accent}66`
                      : '1px solid var(--border-soft)',
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: `${ch.accent}22`,
                        color: ch.accent,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {ch.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--snow)' }}>{ch.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{ch.desc}</div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 13,
                      color: val > 0.02 ? ch.accent : 'var(--text-dim)',
                      minWidth: 42,
                      textAlign: 'right',
                    }}
                  >
                    {Math.round(val * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={val}
                  onChange={(e) => onChangeAmbient(ch.key, Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
            );
          })}
        </div>

        <div
          style={{
            marginTop: 'auto',
            padding: '12px 14px',
            borderRadius: 13,
            background: 'rgba(10, 18, 32, 0.55)',
            border: '1px dashed var(--border-warm)',
            fontSize: 12.5,
            color: 'var(--text-muted)',
            lineHeight: 1.6,
          }}
        >
          💡 <strong style={{ color: 'var(--gold-light)' }}>听歌科研小技巧</strong>：
          即使切换到「雪夜书房」或「霜花画室」，这里的本地歌单、八音盒和白噪音混音都会在后台持续伴奏，底部的迷你浮窗可随时控制暂停和音量。
        </div>
      </section>
    </div>
  );
};
