import React, { useEffect, useRef, useState } from 'react';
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
  const [vizMode, setVizMode] = useState<'vinyl' | 'crystalBars' | 'mirrorBars'>('vinyl');
  const vizModeRef = useRef(vizMode);
  const isPlayingRef = useRef(false);

  const isMusicActive = activeSource === 'local' ? localPlaying : builtinPlaying;

  useEffect(() => {
    vizModeRef.current = vizMode;
  }, [vizMode]);

  useEffect(() => {
    isPlayingRef.current = isMusicActive;
  }, [isMusicActive]);

  // Real-Time Winter Audio Visualizer (Vinyl Turntable / Aurora Ribbons / Snowglobe Halo)
  useEffect(() => {
    const canvas = vizCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let phase = 0;
    let vinylAngle = 0;
    let armAngle = -0.34; // resting position

    const motes = Array.from({ length: 32 }, (_, i) => ({
      x: ((i * 173) % 100) / 100,
      y: ((i * 293) % 100) / 100,
      r: 0.9 + (i % 3) * 0.65,
      speed: 0.0005 + (i % 4) * 0.00028,
      phase: i * 0.8,
    }));

    const draw = () => {
      phase += 0.02;
      const w = canvas.width;
      const h = canvas.height;
      const freq = soundEngine.getFrequencyData();
      const playing = isPlayingRef.current;
      const mode = vizModeRef.current;

      // Band energy helpers
      let bass = 0;
      let mid = 0;
      let high = 0;
      for (let i = 0; i < 10; i++) bass += freq[i] / 255;
      for (let i = 10; i < 32; i++) mid += freq[i] / 255;
      for (let i = 32; i < 64; i++) high += freq[i] / 255;
      bass /= 10;
      mid /= 22;
      high /= 32;
      const energy = bass * 0.45 + mid * 0.35 + high * 0.2;

      ctx.clearRect(0, 0, w, h);

      // Velvet winter night backdrop
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 14, w * 0.5, h * 0.5, w * 0.58);
      bg.addColorStop(0, `rgba(28, 48, 78, ${0.55 + energy * 0.25})`);
      bg.addColorStop(0.55, 'rgba(12, 23, 42, 0.72)');
      bg.addColorStop(1, 'rgba(6, 12, 24, 0.92)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Gentle drifting winter starlight motes
      for (const m of motes) {
        m.y -= m.speed * (1 + energy * 2.4);
        if (m.y < -0.04) m.y = 1.04;
        const mx = m.x * w + Math.sin(phase + m.phase) * 8;
        const my = m.y * h;
        const a = 0.22 + 0.35 * Math.abs(Math.sin(phase * 1.4 + m.phase));
        ctx.fillStyle = `rgba(255, 236, 186, ${a})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (mode === 'vinyl') {
        // === MODE 1: COZY MIDNIGHT VINYL TURNTABLE + FLOWING WAVE ===
        if (playing) {
          vinylAngle += 0.016 + energy * 0.012;
        }
        const targetArm = playing ? 0.06 : -0.32;
        armAngle += (targetArm - armAngle) * 0.07;

        // Subtle silk soundwave ribbon behind the turntable
        const drawBackRibbon = (offsetY: number, amp: number, color: string, speed: number) => {
          ctx.save();
          ctx.beginPath();
          for (let x = 0; x <= w; x += 12) {
            const norm = x / w;
            const bin = Math.min(freq.length - 1, Math.floor(Math.abs(norm - 0.5) * 60));
            const fv = (freq[bin] / 255) * 28;
            const envelope = Math.sin(norm * Math.PI);
            const y =
              offsetY +
              (Math.sin(norm * 7 + phase * speed) * amp + Math.cos(norm * 13 - phase * 0.8) * (amp * 0.45) + fv) *
                envelope;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.shadowColor = color;
          ctx.shadowBlur = 14;
          ctx.stroke();
          ctx.restore();
        };

        drawBackRibbon(h * 0.5, 9 + bass * 22, 'rgba(244, 185, 88, 0.36)', 1.2);
        drawBackRibbon(h * 0.5, 7 + mid * 20, 'rgba(114, 214, 182, 0.3)', -1.5);
        drawBackRibbon(h * 0.5, 6 + high * 18, 'rgba(224, 99, 119, 0.26)', 1.9);

        const cx = w * 0.46;
        const cy = h * 0.53;
        const discR = Math.min(w, h) * 0.43;

        // Expanding soft acoustic halo rings when music plays
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const pulse = ((phase * 0.45 + rIdx * 0.33) % 1);
          const haloR = discR + 4 + pulse * (24 + energy * 34);
          const alpha = (1 - pulse) * (playing ? 0.34 + energy * 0.3 : 0.1);
          ctx.strokeStyle = rIdx % 2 === 0 ? `rgba(255, 224, 150, ${alpha})` : `rgba(126, 230, 196, ${alpha})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Vinyl shadow & warm gold platter rim
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.arc(0, 0, discR + 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(244, 185, 88, 0.24)';
        ctx.fill();

        // Spinning Vinyl Disc
        ctx.rotate(vinylAngle);
        const discGrad = ctx.createRadialGradient(0, 0, discR * 0.22, 0, 0, discR);
        discGrad.addColorStop(0, '#161d2b');
        discGrad.addColorStop(0.55, '#0a0e17');
        discGrad.addColorStop(0.88, '#1a2436');
        discGrad.addColorStop(1, '#080c14');
        ctx.fillStyle = discGrad;
        ctx.beginPath();
        ctx.arc(0, 0, discR, 0, Math.PI * 2);
        ctx.fill();

        // Fine concentric vinyl grooves
        ctx.strokeStyle = 'rgba(255, 240, 210, 0.085)';
        ctx.lineWidth = 1;
        for (let gr = discR * 0.44; gr < discR * 0.95; gr += 6.2) {
          ctx.beginPath();
          ctx.arc(0, 0, gr, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Specular diagonal vinyl sheen
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const sheen = ctx.createLinearGradient(-discR, -discR, discR, discR);
        sheen.addColorStop(0.28, 'rgba(255,255,255,0)');
        sheen.addColorStop(0.46, 'rgba(255,232,175,0.18)');
        sheen.addColorStop(0.54, 'rgba(130,224,200,0.13)');
        sheen.addColorStop(0.72, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheen;
        ctx.beginPath();
        ctx.arc(0, 0, discR - 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Crimson-Gold 12·24 Center Label
        const labelR = discR * 0.37;
        const labelGrad = ctx.createLinearGradient(-labelR, -labelR, labelR, labelR);
        labelGrad.addColorStop(0, '#cf4b60');
        labelGrad.addColorStop(1, '#7c2538');
        ctx.fillStyle = labelGrad;
        ctx.beginPath();
        ctx.arc(0, 0, labelR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffe29a';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Inner thin decorative gold ring on label
        ctx.strokeStyle = 'rgba(255, 232, 175, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, labelR * 0.82, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffebb5';
        ctx.font = 'bold 16px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('EVE', 0, -10);
        ctx.font = '600 13px Consolas, monospace';
        ctx.fillText('12·24', 0, 21);

        // Spindle hole
        ctx.fillStyle = '#090e18';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 228, 160, 0.6)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // Brass Tonearm on right side
        const pivotX = cx + discR + 54;
        const pivotY = cy - discR * 0.56;
        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.fillStyle = '#382a1e';
        ctx.strokeStyle = '#f4b958';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.rotate(armAngle);
        ctx.strokeStyle = '#ecc982';
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-16, discR * 0.82);
        ctx.lineTo(-42, discR * 1.08);
        ctx.stroke();

        // Cartridge head
        ctx.fillStyle = '#f4b958';
        ctx.beginPath();
        ctx.roundRect(-52, discR * 1.03, 17, 10, 3.5);
        ctx.fill();
        ctx.restore();
      } else if (mode === 'crystalBars') {
        // === MODE 2: HI-FI FROST CRYSTAL SEGMENTED EQUALIZER BARS ===
        const barCount = 28;
        const padX = 28;
        const gapX = 6;
        const barW = (w - padX * 2 - gapX * (barCount - 1)) / barCount;
        const baseY = h * 0.78;
        const maxH = h * 0.58;
        const segH = 6;
        const segGap = 3;
        const segStep = segH + segGap;

        // Subtle glass horizon reflection line
        ctx.strokeStyle = 'rgba(130, 210, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padX, baseY + 3);
        ctx.lineTo(w - padX, baseY + 3);
        ctx.stroke();

        for (let i = 0; i < barCount; i++) {
          const bin = Math.min(freq.length - 1, Math.floor((i / barCount) * 44) + 1);
          const raw = freq[bin] / 255;
          const idle = 0.08 + 0.06 * Math.sin(phase * 1.6 + i * 0.35);
          const val = Math.max(idle, raw);
          const totalH = val * maxH;
          const segments = Math.max(1, Math.floor(totalH / segStep));
          const x = padX + i * (barW + gapX);

          for (let s = 0; s < segments; s++) {
            const frac = s / Math.max(1, Math.floor(maxH / segStep));
            const y = baseY - (s + 1) * segStep + segGap;
            // Cool winter ice-crystal palette (teal -> sapphire -> ice cyan)
            const hue = 172 + frac * 34; // 172 (mint teal) -> 206 (ice cyan-blue)
            const light = 46 + frac * 30;
            ctx.fillStyle = `hsla(${hue}, 82%, ${light}%, 0.92)`;
            ctx.beginPath();
            ctx.roundRect(x, y, barW, segH, 2.5);
            ctx.fill();
          }

          // Soft mirror reflection below baseline
          const reflH = Math.min(34, totalH * 0.26);
          const reflGrad = ctx.createLinearGradient(0, baseY + 5, 0, baseY + 5 + reflH);
          reflGrad.addColorStop(0, 'rgba(92, 198, 255, 0.22)');
          reflGrad.addColorStop(1, 'rgba(92, 198, 255, 0)');
          ctx.fillStyle = reflGrad;
          ctx.beginPath();
          ctx.roundRect(x, baseY + 5, barW, reflH, 2.5);
          ctx.fill();
        }
      } else {
        // === MODE 3: AURORA SYMMETRIC CENTER-MIRRORED WAVEFORM BARS ===
        const barCount = 46;
        const padX = 26;
        const gapX = 5;
        const barW = (w - padX * 2 - gapX * (barCount - 1)) / barCount;
        const midY = h * 0.54;
        const maxHalfH = h * 0.34;

        // Subtle center axis glow
        ctx.strokeStyle = 'rgba(126, 230, 196, 0.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padX, midY);
        ctx.lineTo(w - padX, midY);
        ctx.stroke();

        for (let i = 0; i < barCount; i++) {
          const distFromCenter = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
          const bin = Math.min(freq.length - 1, Math.floor(distFromCenter * 42) + 1);
          const raw = freq[bin] / 255;
          const idle = (0.09 + 0.06 * Math.cos(phase * 1.5 - i * 0.26)) * (1 - distFromCenter * 0.45);
          const val = Math.max(idle, raw);
          const halfH = Math.max(4, val * maxHalfH);
          const x = padX + i * (barW + gapX);

          // Cool aurora teal -> starlight blue -> frost lavender gradient
          const grad = ctx.createLinearGradient(0, midY - halfH, 0, midY + halfH);
          grad.addColorStop(0, '#8ef5d4');
          grad.addColorStop(0.5, '#6cb8ff');
          grad.addColorStop(1, '#b69eff');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, midY - halfH, barW, halfH * 2, barW * 0.5);
          ctx.fill();
        }
      }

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

          <div style={{ position: 'relative' }}>
            <canvas
              ref={vizCanvasRef}
              width={680}
              height={280}
              style={{
                width: '100%',
                height: 268,
                display: 'block',
                borderRadius: 14,
                border: '1px solid var(--border-warm)',
                background: 'rgba(6, 12, 24, 0.65)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                display: 'flex',
                gap: 5,
                background: 'rgba(8, 16, 30, 0.72)',
                padding: 4,
                borderRadius: 999,
                border: '1px solid var(--border-soft)',
                backdropFilter: 'blur(8px)',
              }}
            >
              {(
                [
                  { id: 'vinyl', label: '💿 黑胶唱盘' },
                  { id: 'crystalBars', label: '📊 冰晶频谱柱' },
                  { id: 'mirrorBars', label: '🎚️ 极光对称柱' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  className="btn btn-sm"
                  onClick={() => setVizMode(m.id)}
                  style={{
                    padding: '3px 9px',
                    fontSize: 11.5,
                    borderRadius: 999,
                    background: vizMode === m.id ? 'var(--gold-dim)' : 'transparent',
                    borderColor: vizMode === m.id ? 'var(--border-bright)' : 'transparent',
                    color: vizMode === m.id ? 'var(--gold-light)' : 'var(--text-muted)',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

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
