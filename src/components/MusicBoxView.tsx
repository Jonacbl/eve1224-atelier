import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Save, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { SavedMelody, SynthTimbre } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface MusicBoxViewProps {
  savedMelodies: SavedMelody[];
  onSaveMelody: (melody: SavedMelody) => void;
  onDeleteMelody: (id: string) => void;
  onNotify: (msg: string) => void;
}

interface ScaleDef {
  id: string;
  name: string;
  notes: { midi: number; label: string; key: string }[]; // high to low for sequencer rows
}

const SCALES: ScaleDef[] = [
  {
    id: 'pentatonic',
    name: '冬日五声 (零踩雷)',
    notes: [
      { midi: 84, label: 'C6', key: 'K' },
      { midi: 81, label: 'A5', key: 'J' },
      { midi: 79, label: 'G5', key: 'H' },
      { midi: 76, label: 'E5', key: 'G' },
      { midi: 74, label: 'D5', key: 'F' },
      { midi: 72, label: 'C5', key: 'D' },
      { midi: 69, label: 'A4', key: 'S' },
      { midi: 67, label: 'G4', key: 'A' },
    ],
  },
  {
    id: 'cmajor',
    name: 'C大调圣诞音阶',
    notes: [
      { midi: 84, label: 'C6', key: 'K' },
      { midi: 83, label: 'B5', key: 'J' },
      { midi: 81, label: 'A5', key: 'H' },
      { midi: 79, label: 'G5', key: 'G' },
      { midi: 77, label: 'F5', key: 'F' },
      { midi: 76, label: 'E5', key: 'D' },
      { midi: 74, label: 'D5', key: 'S' },
      { midi: 72, label: 'C5', key: 'A' },
    ],
  },
  {
    id: 'lydian',
    name: '星光梦幻 Lydian',
    notes: [
      { midi: 84, label: 'C6', key: 'K' },
      { midi: 83, label: 'B5', key: 'J' },
      { midi: 81, label: 'A5', key: 'H' },
      { midi: 79, label: 'G5', key: 'G' },
      { midi: 78, label: 'F#5', key: 'F' },
      { midi: 76, label: 'E5', key: 'D' },
      { midi: 74, label: 'D5', key: 'S' },
      { midi: 72, label: 'C5', key: 'A' },
    ],
  },
];

const STEPS = 16;

function createEmptyGrid(): boolean[][] {
  return Array.from({ length: 8 }, () => Array(STEPS).fill(false));
}

// Handcrafted musical demo patterns (8 rows high->low x 16 steps)
const PATTERNS: { name: string; scaleId: string; bpm: number; cells: [number, number][] }[] = [
  {
    name: '🎂 12·24 生日星光片段',
    scaleId: 'pentatonic',
    bpm: 108,
    cells: [
      [7, 0], [7, 1], [6, 2], [7, 4], [5, 6], [4, 8],
      [7, 10], [7, 11], [6, 12], [7, 13], [4, 14], [5, 15],
    ],
  },
  {
    name: '🎄 圣诞铃声八音盒',
    scaleId: 'cmajor',
    bpm: 124,
    cells: [
      [5, 0], [5, 1], [5, 2], [5, 4], [5, 5], [5, 6],
      [5, 8], [3, 9], [7, 10], [6, 11], [5, 12], [0, 14],
    ],
  },
  {
    name: '❄️ 平安夜雪落琶音',
    scaleId: 'pentatonic',
    bpm: 88,
    cells: [
      [7, 0], [5, 1], [3, 2], [2, 3], [0, 4], [2, 5], [3, 6], [5, 7],
      [6, 8], [4, 9], [2, 10], [1, 11], [0, 12], [2, 13], [4, 14], [5, 15],
    ],
  },
];

interface RisingParticle {
  x: number;
  y: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
  label: string;
}

export const MusicBoxView: React.FC<MusicBoxViewProps> = ({
  savedMelodies,
  onSaveMelody,
  onDeleteMelody,
  onNotify,
}) => {
  const [scaleId, setScaleId] = useState('pentatonic');
  const [timbre, setTimbre] = useState<SynthTimbre>('musicbox');
  const [bpm, setBpm] = useState(104);
  const [grid, setGrid] = useState<boolean[][]>(() => {
    const g = createEmptyGrid();
    PATTERNS[2].cells.forEach(([r, c]) => {
      g[r][c] = true;
    });
    return g;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [activeKeyRow, setActiveKeyRow] = useState<number | null>(null);
  const [melodyName, setMelodyName] = useState('我的 12·24 旋律');

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<RisingParticle[]>([]);
  const gridRef = useRef(grid);
  const scaleRef = useRef(SCALES[0]);
  const timbreRef = useRef(timbre);

  const scale = SCALES.find((s) => s.id === scaleId) ?? SCALES[0];

  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);

  useEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useEffect(() => {
    timbreRef.current = timbre;
  }, [timbre]);

  const spawnNoteParticle = useCallback((rowIdx: number, label: string) => {
    const canvas = stageCanvasRef.current;
    const w = canvas ? canvas.width : 800;
    const h = canvas ? canvas.height : 170;
    const colors = ['#ffe59e', '#ff9eb5', '#7ef2c8', '#9fd4ff', '#f4b958', '#d4b8ff', '#8be8c2', '#ffd180'];
    // Low notes on left, high notes on right
    const normX = (7 - rowIdx + 0.5) / 8;
    particlesRef.current.push({
      x: normX * w + (Math.random() - 0.5) * 28,
      y: h - 18,
      vy: 1.4 + Math.random() * 1.2,
      r: 8 + Math.random() * 8,
      color: colors[rowIdx % colors.length],
      alpha: 1,
      label,
    });
  }, []);

  const triggerRowNote = useCallback(
    (rowIdx: number) => {
      const note = scaleRef.current.notes[rowIdx];
      if (!note) return;
      soundEngine.playNote(note.midi, 1.35, 0.72, timbreRef.current);
      spawnNoteParticle(rowIdx, note.label);
      setActiveKeyRow(rowIdx);
      window.setTimeout(() => setActiveKeyRow((prev) => (prev === rowIdx ? null : prev)), 180);
    },
    [spawnNoteParticle]
  );

  // Computer keyboard playing (A S D F G H J K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const upper = e.key.toUpperCase();
      const idx = scaleRef.current.notes.findIndex((n) => n.key === upper);
      if (idx !== -1) {
        triggerRowNote(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerRowNote]);

  // Step Sequencer Timer
  useEffect(() => {
    if (!isPlaying) {
      setCurrentStep(-1);
      return;
    }
    let step = 0;
    const stepMs = (60 / bpm / 2) * 1000; // eighth notes
    const tick = () => {
      setCurrentStep(step);
      const curGrid = gridRef.current;
      const curScale = scaleRef.current;
      for (let r = 0; r < 8; r++) {
        if (curGrid[r][step]) {
          const note = curScale.notes[r];
          soundEngine.playNote(note.midi, 1.15, 0.65, timbreRef.current);
          spawnNoteParticle(r, note.label);
        }
      }
      step = (step + 1) % STEPS;
    };
    tick();
    const id = window.setInterval(tick, stepMs);
    return () => clearInterval(id);
  }, [isPlaying, bpm, spawnNoteParticle]);

  // Rising Musical Starlight Canvas animation
  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let animId = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle music staff lines
      ctx.strokeStyle = 'rgba(244, 185, 88, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 5; i++) {
        const y = (h / 6) * i;
        ctx.beginPath();
        ctx.moveTo(16, y);
        ctx.lineTo(w - 16, y);
        ctx.stroke();
      }

      particlesRef.current = particlesRef.current.filter((p) => {
        p.y -= p.vy;
        p.alpha -= 0.013;
        p.r += 0.22;
        if (p.alpha <= 0) return false;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r * 2.2);
        glow.addColorStop(0, p.color);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '600 12px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, p.x, p.y + 4);
        ctx.restore();
        return true;
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const toggleCell = (row: number, col: number) => {
    setGrid((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = !next[row][col];
      if (next[row][col]) {
        const note = scale.notes[row];
        soundEngine.playNote(note.midi, 0.9, 0.6, timbre);
        spawnNoteParticle(row, note.label);
      }
      return next;
    });
  };

  const applyPattern = (pat: (typeof PATTERNS)[number]) => {
    setScaleId(pat.scaleId);
    setBpm(pat.bpm);
    const next = createEmptyGrid();
    pat.cells.forEach(([r, c]) => {
      next[r][c] = true;
    });
    setGrid(next);
    setIsPlaying(true);
    onNotify(`已加载旋律模板：${pat.name}`);
  };

  const handleRandomSparkle = () => {
    const next = createEmptyGrid();
    for (let c = 0; c < STEPS; c++) {
      if (Math.random() > 0.25) {
        const r = Math.floor(Math.random() * 8);
        next[r][c] = true;
      }
      if (c % 4 === 0 && Math.random() > 0.4) {
        next[5 + Math.floor(Math.random() * 3)][c] = true;
      }
    }
    setGrid(next);
    setIsPlaying(true);
    onNotify('随机生成了一段雪夜八音盒旋律！');
  };

  const handleSaveCurrent = () => {
    const name = melodyName.trim() || `雪夜旋律 ${savedMelodies.length + 1}`;
    onSaveMelody({
      id: `mel-${Date.now()}`,
      name,
      bpm,
      scaleId,
      timbre,
      grid: grid.map((r) => [...r]),
    });
  };

  return (
    <div style={{ maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Interactive Visual Stage & Playable Snowfall Keys */}
      <section className="glass-panel warm">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 className="section-heading">
              <Sparkles size={20} color="#f4b958" />
              星光八音盒编曲台 · Playable Celesta & Sequencer
            </h2>
            <p className="section-sub">
              直接按键盘 <strong style={{ color: 'var(--gold-light)' }}>A S D F G H J K</strong> 即兴弹奏，或在下方星点网格谱写专属循环旋律
            </p>
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {(['musicbox', 'piano', 'harp', 'synth'] as SynthTimbre[]).map((t) => (
              <button
                key={t}
                className="btn btn-sm"
                onClick={() => setTimbre(t)}
                style={{
                  background: timbre === t ? 'var(--gold-dim)' : undefined,
                  borderColor: timbre === t ? 'var(--border-bright)' : undefined,
                  color: timbre === t ? 'var(--gold-light)' : undefined,
                }}
              >
                {t === 'musicbox' ? '🔔 八音盒' : t === 'piano' ? '🎹 柔和钢琴' : t === 'harp' ? '❄️ 冰雪竖琴' : '🌌 暖冬合成器'}
              </button>
            ))}
          </div>
        </div>

        {/* Rising Starlight Canvas */}
        <canvas
          ref={stageCanvasRef}
          width={1100}
          height={145}
          style={{
            width: '100%',
            height: 135,
            marginTop: 12,
            borderRadius: 14,
            background: 'rgba(6, 12, 24, 0.56)',
            border: '1px solid var(--border-soft)',
          }}
        />

        {/* Playable Piano/Celesta Keys (Low -> High left to right) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(8, 1fr)',
            gap: 8,
            marginTop: 10,
          }}
        >
          {[...scale.notes].reverse().map((note, revIdx) => {
            const actualRow = 7 - revIdx;
            const isLit = activeKeyRow === actualRow;
            return (
              <button
                key={note.midi}
                onMouseDown={() => triggerRowNote(actualRow)}
                style={{
                  height: 62,
                  borderRadius: 12,
                  border: isLit ? '1px solid #ffe4a1' : '1px solid var(--border-soft)',
                  background: isLit
                    ? 'linear-gradient(180deg, #ffe59e 0%, #f4b958 100%)'
                    : 'linear-gradient(180deg, rgba(25, 42, 68, 0.85) 0%, rgba(14, 24, 42, 0.95) 100%)',
                  color: isLit ? '#1d1205' : 'var(--snow)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  boxShadow: isLit ? '0 0 22px rgba(244, 185, 88, 0.55)' : 'none',
                  transition: 'all 0.1s ease',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 14 }}>{note.label}</span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    opacity: isLit ? 0.85 : 0.55,
                  }}
                >
                  键 {note.key}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom 16-Step Starlight Sequencer */}
      <section className="glass-panel">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-gold" onClick={() => setIsPlaying((p) => !p)}>
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
              {isPlaying ? '停止循环' : '播放编曲'}
            </button>
            <button className="btn btn-sm" onClick={handleRandomSparkle}>
              <Wand2 size={14} />
              随机灵感
            </button>
            <button
              className="btn btn-sm"
              onClick={() => {
                setGrid(createEmptyGrid());
                setIsPlaying(false);
              }}
            >
              <RotateCcw size={14} />
              清空
            </button>

            <select
              className="select"
              value={scaleId}
              onChange={(e) => setScaleId(e.target.value)}
              style={{ padding: '6px 10px', fontSize: 12.5 }}
            >
              {SCALES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>速度</span>
              <input
                type="range"
                min={64}
                max={156}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                style={{ width: 96 }}
              />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--gold-light)' }}>
                {bpm} BPM
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {PATTERNS.map((pat) => (
              <button key={pat.name} className="btn btn-sm" onClick={() => applyPattern(pat)}>
                {pat.name}
              </button>
            ))}
          </div>
        </div>

        {/* 8 x 16 Sequencer Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
          {scale.notes.map((note, rIdx) => (
            <div key={note.midi} style={{ display: 'grid', gridTemplateColumns: '52px repeat(16, minmax(34px, 1fr))', gap: 5, alignItems: 'center' }}>
              <button
                className="btn btn-sm"
                style={{ padding: '5px 0', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}
                onClick={() => triggerRowNote(rIdx)}
              >
                {note.label}
              </button>
              {Array.from({ length: STEPS }, (_, cIdx) => {
                const active = grid[rIdx][cIdx];
                const isPlayhead = currentStep === cIdx;
                const isMeasureStart = cIdx % 4 === 0;
                return (
                  <button
                    key={cIdx}
                    onClick={() => toggleCell(rIdx, cIdx)}
                    style={{
                      height: 30,
                      borderRadius: 8,
                      cursor: 'pointer',
                      border: active
                        ? '1px solid #ffe6a3'
                        : isPlayhead
                          ? '1px solid rgba(244, 185, 88, 0.5)'
                          : isMeasureStart
                            ? '1px solid rgba(255, 255, 255, 0.14)'
                            : '1px solid rgba(255, 255, 255, 0.06)',
                      background: active
                        ? isPlayhead
                          ? '#fff4d4'
                          : 'linear-gradient(135deg, #ffe299, #f4b958)'
                        : isPlayhead
                          ? 'rgba(244, 185, 88, 0.16)'
                          : isMeasureStart
                            ? 'rgba(255, 255, 255, 0.06)'
                            : 'rgba(255, 255, 255, 0.025)',
                      boxShadow: active ? '0 0 12px rgba(244, 185, 88, 0.4)' : 'none',
                      transition: 'all 0.12s ease',
                    }}
                    title={`${note.label} · 拍 ${cIdx + 1}`}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Save / Load Custom Melodies */}
        <div
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: '1px solid var(--border-soft)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              className="input"
              value={melodyName}
              onChange={(e) => setMelodyName(e.target.value)}
              placeholder="给这段旋律起个名字..."
              style={{ width: 210, padding: '6px 10px', fontSize: 12.5 }}
            />
            <button className="btn btn-sm btn-pine" onClick={handleSaveCurrent}>
              <Save size={14} />
              收藏旋律
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {savedMelodies.map((m) => (
              <div
                key={m.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-soft)',
                  borderRadius: 10,
                  padding: '3px 6px 3px 10px',
                }}
              >
                <button
                  className="btn-ghost"
                  style={{ border: 'none', background: 'none', color: 'var(--gold-light)', cursor: 'pointer', fontSize: 12 }}
                  onClick={() => {
                    setScaleId(m.scaleId);
                    setBpm(m.bpm);
                    setTimbre(m.timbre);
                    setGrid(m.grid.map((r) => [...r]));
                    setIsPlaying(true);
                    onNotify(`正在播放收藏旋律：${m.name}`);
                  }}
                >
                  🎵 {m.name}
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ width: 22, height: 22 }}
                  onClick={() => onDeleteMelody(m.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
