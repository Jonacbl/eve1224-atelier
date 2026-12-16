import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cake,
  Flame,
  Gamepad2,
  Mic,
  MicOff,
  Play,
  Sparkles,
  TreePine,
  Trophy,
  Wind,
} from 'lucide-react';
import { BirthdayWish, TreeOrnament } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface CelebrationViewProps {
  birthdayName: string;
  ornaments: TreeOrnament[];
  wishes: BirthdayWish[];
  highScore: number;
  onAddWish: (text: string) => void;
  onAddCustomOrnament: (x: number, y: number, title: string) => void;
  onRecordGameScore: (score: number) => void;
  onTriggerFireworks: () => void;
  onNotify: (msg: string) => void;
}

interface CandleState {
  x: number;
  label: string;
  lit: boolean;
  health: number; // 1 -> 0 when blowing
  smoke: { x: number; y: number; alpha: number; r: number }[];
}

interface FallingItem {
  x: number;
  y: number;
  vy: number;
  kind: 'star' | 'gift' | 'candle' | 'icicle';
  r: number;
  rot: number;
}

export const CelebrationView: React.FC<CelebrationViewProps> = ({
  birthdayName,
  ornaments,
  wishes,
  highScore,
  onAddWish,
  onAddCustomOrnament,
  onRecordGameScore,
  onTriggerFireworks,
  onNotify,
}) => {
  // === CAKE & CANDLES STATE ===
  const cakeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const candlesRef = useRef<CandleState[]>([
    { x: 0.32, label: '1', lit: true, health: 1, smoke: [] },
    { x: 0.41, label: '2', lit: true, health: 1, smoke: [] },
    { x: 0.5, label: '★', lit: true, health: 1, smoke: [] },
    { x: 0.59, label: '2', lit: true, health: 1, smoke: [] },
    { x: 0.68, label: '4', lit: true, health: 1, smoke: [] },
  ]);
  const blowingRef = useRef(false);
  const micBlowLevelRef = useRef(0);
  const celebratedRef = useRef(false);

  const [litCount, setLitCount] = useState(5);
  const [micActive, setMicActive] = useState(false);
  const [wishDraft, setWishDraft] = useState('');
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number>(0);

  // === RIGHT SIDE: TREE vs MINI-GAME ===
  const [rightTab, setRightTab] = useState<'tree' | 'game'>('tree');
  const [selectedOrnament, setSelectedOrnament] = useState<TreeOrnament | null>(ornaments[0] ?? null);
  const [quickOrnText, setQuickOrnText] = useState('');
  const [placingMode, setPlacingMode] = useState(false);

  // === MINI-GAME STATE ===
  const gameCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameRunning, setGameRunning] = useState(false);
  const [gameScore, setGameScore] = useState(0);
  const [gameCombo, setGameCombo] = useState(0);
  const [gameTimeLeft, setGameTimeLeft] = useState(45);
  const [lastGameSummary, setLastGameSummary] = useState<string | null>(null);

  const playerXRef = useRef(0.5);
  const keysRef = useRef({ left: false, right: false });
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const itemsRef = useRef<FallingItem[]>([]);

  // Relight all candles
  const handleRelight = useCallback(() => {
    candlesRef.current = candlesRef.current.map((c) => ({
      ...c,
      lit: true,
      health: 1,
      smoke: [],
    }));
    celebratedRef.current = false;
    setLitCount(5);
    soundEngine.playNote(76, 0.8, 0.45, 'harp');
    onNotify('已重新点亮 12·24 生日蜡烛！');
  }, [onNotify]);

  // Toggle Microphone Blow Detection
  const stopMic = useCallback(() => {
    cancelAnimationFrame(micRafRef.current);
    micBlowLevelRef.current = 0;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setMicActive(false);
  }, []);

  const toggleMic = async () => {
    if (micActive) {
      stopMic();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const ctx = soundEngine.ensureContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);
      onNotify('麦克风已开启！对着麦克风轻轻吹气就能吹灭蜡烛 🌬️');

      const loop = () => {
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);
        micBlowLevelRef.current = rms > 0.08 ? Math.min(1, rms * 3.5) : 0;
        micRafRef.current = requestAnimationFrame(loop);
      };
      micRafRef.current = requestAnimationFrame(loop);
    } catch {
      onNotify('未能获取麦克风权限，可以直接长按「吹灭蜡烛」按钮或空格键许愿！');
    }
  };

  useEffect(() => {
    return () => stopMic();
  }, [stopMic]);

  // Cake & Flame Physics Canvas Loop
  useEffect(() => {
    const canvas = cakeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let t = 0;

    const render = () => {
      t += 0.05;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Warm night backdrop inside cake card
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.32, 16, w * 0.5, h * 0.5, w * 0.65);
      const anyLit = candlesRef.current.some((c) => c.lit);
      bg.addColorStop(0, anyLit ? 'rgba(255, 200, 100, 0.22)' : 'rgba(120, 170, 255, 0.14)');
      bg.addColorStop(1, 'rgba(7, 14, 26, 0.05)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Process blowing force
      const blowForce = Math.max(blowingRef.current ? 0.9 : 0, micBlowLevelRef.current);
      if (blowForce > 0.15) {
        let remaining = 0;
        candlesRef.current.forEach((c) => {
          if (c.lit) {
            c.health -= (0.018 + Math.random() * 0.015) * blowForce;
            if (c.health <= 0) {
              c.lit = false;
              c.health = 0;
              // Spawn smoke puffs
              for (let s = 0; s < 8; s++) {
                c.smoke.push({
                  x: c.x * w + (Math.random() - 0.5) * 6,
                  y: h * 0.36 - s * 5,
                  alpha: 0.72 - s * 0.06,
                  r: 4 + s * 1.6,
                });
              }
            }
          }
          if (c.lit) remaining++;
        });
        setLitCount((prev) => (prev !== remaining ? remaining : prev));

        if (remaining === 0 && !celebratedRef.current) {
          celebratedRef.current = true;
          onTriggerFireworks();
          soundEngine.playBirthdayCelebration();
          onNotify(`🎂 蜡烛全部吹灭！愿 ${birthdayName} 的 12·24 生日愿望全部成真！`);
        }
      }

      // Draw Festive Cake Stand
      ctx.fillStyle = '#5c3726';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.87, w * 0.34, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 185, 88, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bottom Cake Tier (Red Velvet & Pine)
      const tier1X = w * 0.21;
      const tier1W = w * 0.58;
      const tier1Y = h * 0.63;
      const tier1H = h * 0.23;
      const cakeGrad = ctx.createLinearGradient(tier1X, tier1Y, tier1X + tier1W, tier1Y);
      cakeGrad.addColorStop(0, '#8d2d41');
      cakeGrad.addColorStop(0.5, '#b63d54');
      cakeGrad.addColorStop(1, '#7a2537');
      ctx.fillStyle = cakeGrad;
      ctx.beginPath();
      ctx.roundRect(tier1X, tier1Y, tier1W, tier1H, 14);
      ctx.fill();

      // Gold ribbon on bottom tier
      ctx.fillStyle = 'rgba(244, 185, 88, 0.75)';
      ctx.fillRect(tier1X, tier1Y + tier1H * 0.62, tier1W, 8);

      // Top Cake Tier (Snow Cream)
      const tier2X = w * 0.28;
      const tier2W = w * 0.44;
      const tier2Y = h * 0.48;
      const tier2H = h * 0.17;
      ctx.fillStyle = '#f6efe2';
      ctx.beginPath();
      ctx.roundRect(tier2X, tier2Y, tier2W, tier2H, 12);
      ctx.fill();

      // Melting snowy cream drips
      ctx.fillStyle = '#fffaf0';
      for (let i = 0; i < 7; i++) {
        const dx = tier2X + 14 + i * ((tier2W - 28) / 6);
        const dropH = 14 + (i % 2) * 10;
        ctx.beginPath();
        ctx.roundRect(dx - 8, tier2Y, 16, dropH, 8);
        ctx.fill();
      }

      // Holly berries & pine garnish along the cake seam
      for (let i = 0; i < 6; i++) {
        const bx = tier1X + 26 + i * ((tier1W - 52) / 5);
        const by = tier1Y + 4;
        ctx.fillStyle = '#2d7a5c';
        ctx.beginPath();
        ctx.ellipse(bx - 7, by, 9, 4, -0.3, 0, Math.PI * 2);
        ctx.ellipse(bx + 7, by, 9, 4, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e04f67';
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cake emblem text
      ctx.fillStyle = '#ffe5a3';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('12 · 24  EVE BIRTHDAY', w * 0.5, tier1Y + tier1H * 0.44);

      // Draw 5 Candles
      candlesRef.current.forEach((c, idx) => {
        const cx = c.x * w;
        const baseY = tier2Y + 2;
        const ch = 46;
        const cw = 12;

        // Striped birthday candle stick
        ctx.fillStyle = idx % 2 === 0 ? '#ffe29a' : '#ff9eb5';
        ctx.beginPath();
        ctx.roundRect(cx - cw / 2, baseY - ch, cw, ch, 4);
        ctx.fill();

        // Label on candle
        ctx.fillStyle = '#3a1b10';
        ctx.font = 'bold 10px Consolas, monospace';
        ctx.fillText(c.label, cx, baseY - ch / 2 + 4);

        // Wick
        ctx.strokeStyle = '#241812';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, baseY - ch);
        ctx.lineTo(cx, baseY - ch - 7);
        ctx.stroke();

        // Lit Flame (bends dynamically when blowing!)
        if (c.lit) {
          const sway = Math.sin(t * 2.1 + idx * 1.4) * 2.5 + blowForce * 16;
          const flameH = (22 + Math.sin(t * 3 + idx) * 2) * (0.45 + c.health * 0.55);
          const fy = baseY - ch - 8;

          // Glow halo
          const halo = ctx.createRadialGradient(cx + sway * 0.4, fy - flameH * 0.5, 1, cx, fy - 10, 34);
          halo.addColorStop(0, 'rgba(255, 224, 130, 0.7)');
          halo.addColorStop(1, 'rgba(255, 160, 40, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, fy - 10, 34, 0, Math.PI * 2);
          ctx.fill();

          // Outer amber flame
          ctx.fillStyle = '#ff9f2e';
          ctx.beginPath();
          ctx.moveTo(cx, fy);
          ctx.quadraticCurveTo(cx - 8 + sway * 0.3, fy - flameH * 0.5, cx + sway, fy - flameH);
          ctx.quadraticCurveTo(cx + 8 + sway * 0.3, fy - flameH * 0.5, cx, fy);
          ctx.fill();

          // Inner bright white-gold core
          ctx.fillStyle = '#fff9d6';
          ctx.beginPath();
          ctx.moveTo(cx, fy - 1);
          ctx.quadraticCurveTo(cx - 4 + sway * 0.25, fy - flameH * 0.4, cx + sway * 0.65, fy - flameH * 0.72);
          ctx.quadraticCurveTo(cx + 4 + sway * 0.25, fy - flameH * 0.4, cx, fy - 1);
          ctx.fill();
        }

        // Rising smoke after extinguishing
        if (c.smoke.length > 0) {
          c.smoke = c.smoke.filter((sm) => {
            sm.y -= 0.75;
            sm.x += Math.sin(t + sm.y * 0.05) * 0.45;
            sm.r += 0.14;
            sm.alpha -= 0.011;
            if (sm.alpha <= 0) return false;
            ctx.fillStyle = `rgba(220, 232, 248, ${sm.alpha})`;
            ctx.beginPath();
            ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
            ctx.fill();
            return true;
          });
        }
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [birthdayName, onNotify, onTriggerFireworks]);

  // === MINI-GAME LOOP ("Catch the Christmas Eve Starlight") ===
  const startMiniGame = () => {
    scoreRef.current = 0;
    comboRef.current = 0;
    itemsRef.current = [];
    playerXRef.current = 0.5;
    setGameScore(0);
    setGameCombo(0);
    setGameTimeLeft(45);
    setLastGameSummary(null);
    setGameRunning(true);
    soundEngine.playNote(72, 0.6, 0.5, 'musicbox');
  };

  // Keyboard controls for mini-game
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Countdown timer for mini-game
  useEffect(() => {
    if (!gameRunning) return;
    const id = window.setInterval(() => {
      setGameTimeLeft((prev) => {
        if (prev <= 1) {
          setGameRunning(false);
          const finalScore = scoreRef.current;
          onRecordGameScore(finalScore);
          setLastGameSummary(
            finalScore >= 150
              ? `🎉 太棒了！得分 ${finalScore}，已为你的圣诞树解锁一颗金色纪念星！`
              : `✨ 本局得分 ${finalScore}，再来一局冲刺 150 分解锁金色挂件吧！`
          );
          if (finalScore >= 150) {
            onTriggerFireworks();
            soundEngine.playFocusCompleteFanfare();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [gameRunning, onRecordGameScore, onTriggerFireworks]);

  // Mini-game Canvas render loop
  useEffect(() => {
    if (rightTab !== 'game') return;
    const canvas = gameCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let spawnTimer = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Night sky arena
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0a1628');
      grad.addColorStop(1, '#142642');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Snow floor
      ctx.fillStyle = 'rgba(244, 240, 232, 0.16)';
      ctx.fillRect(0, h - 22, w, 22);

      if (gameRunning) {
        if (keysRef.current.left) playerXRef.current = Math.max(0.08, playerXRef.current - 0.016);
        if (keysRef.current.right) playerXRef.current = Math.min(0.92, playerXRef.current + 0.016);

        spawnTimer++;
        if (spawnTimer % 26 === 0) {
          const roll = Math.random();
          const kind: FallingItem['kind'] =
            roll < 0.5 ? 'star' : roll < 0.74 ? 'gift' : roll < 0.85 ? 'candle' : 'icicle';
          itemsRef.current.push({
            x: 34 + Math.random() * (w - 68),
            y: -16,
            vy: kind === 'icicle' ? 3.4 + Math.random() * 1.4 : 2.2 + Math.random() * 1.6,
            kind,
            r: kind === 'gift' ? 14 : 12,
            rot: Math.random() * Math.PI * 2,
          });
        }
      }

      const px = playerXRef.current * w;
      const py = h - 38;

      // Update & draw falling items
      itemsRef.current = itemsRef.current.filter((it) => {
        if (gameRunning) {
          it.y += it.vy;
          it.rot += 0.03;
        }
        // Check collision with sleigh lantern
        if (gameRunning && Math.abs(it.x - px) < 42 && Math.abs(it.y - py) < 26) {
          if (it.kind === 'icicle') {
            scoreRef.current = Math.max(0, scoreRef.current - 15);
            comboRef.current = 0;
            soundEngine.playNote(50, 0.25, 0.45, 'synth');
          } else {
            const pts = it.kind === 'star' ? 10 : it.kind === 'gift' ? 25 : 40;
            comboRef.current += 1;
            const bonus = Math.min(20, comboRef.current * 2);
            scoreRef.current += pts + bonus;
            soundEngine.playCatchNote(comboRef.current);
          }
          setGameScore(scoreRef.current);
          setGameCombo(comboRef.current);
          return false;
        }
        if (it.y > h + 24) return false;

        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        if (it.kind === 'star') {
          ctx.fillStyle = '#ffe59e';
          ctx.shadowColor = '#f4b958';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? 11 : 4.5;
            const a = (Math.PI * i) / 5;
            if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
        } else if (it.kind === 'gift') {
          ctx.fillStyle = '#e06377';
          ctx.fillRect(-11, -11, 22, 22);
          ctx.fillStyle = '#ffe49e';
          ctx.fillRect(-2.5, -11, 5, 22);
          ctx.fillRect(-11, -2.5, 22, 5);
        } else if (it.kind === 'candle') {
          ctx.fillStyle = '#fff3d1';
          ctx.fillRect(-5, -8, 10, 18);
          ctx.fillStyle = '#ff9f2e';
          ctx.beginPath();
          ctx.arc(0, -12, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Icicle obstacle
          ctx.fillStyle = '#6b94c7';
          ctx.beginPath();
          ctx.moveTo(0, 14);
          ctx.lineTo(-8, -10);
          ctx.lineTo(8, -10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        return true;
      });

      // Draw Sleigh / Golden Lantern Catcher
      ctx.save();
      ctx.translate(px, py);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, 'rgba(244, 185, 88, 0.45)');
      glow.addColorStop(1, 'rgba(244, 185, 88, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#c9485b';
      ctx.strokeStyle = '#ffe49e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-36, -9, 72, 20, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffe59e';
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('12·24', 0, 5);
      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [rightTab, gameRunning]);

  const handleSubmitWish = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wishDraft.trim();
    if (!trimmed) return;
    onAddWish(trimmed);
    setWishDraft('');
    onTriggerFireworks();
  };

  const handleTreeClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placingMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0.22, Math.min(0.78, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.2, Math.min(0.82, (e.clientY - rect.top) / rect.height));
    const title = quickOrnText.trim() || `平安夜星愿 #${ornaments.length + 1}`;
    onAddCustomOrnament(nx, ny, title);
    setQuickOrnText('');
    setPlacingMode(false);
  };

  return (
    <div className="grid-celebration">
      {/* LEFT: Interactive 12·24 Birthday Cake & Wish Jar */}
      <section className="glass-panel warm" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2 className="section-heading">
              <Cake size={20} color="#f4b958" />
              12·24 平安夜互动生日蛋糕
            </h2>
            <p className="section-sub">
              长按吹气（或开启麦克风真实吹气）吹灭「1·2·★·2·4」五支蜡烛许愿！
            </p>
          </div>
          <span className={`badge ${litCount > 0 ? 'badge-gold' : 'badge-berry'}`}>
            {litCount > 0 ? `🔥 ${litCount}/5 燃亮中` : '✨ 愿望已启程'}
          </span>
        </div>

        {/* Cake Canvas */}
        <div
          style={{
            borderRadius: 16,
            border: '1px solid var(--border-warm)',
            background: 'rgba(8, 15, 28, 0.56)',
            overflow: 'hidden',
          }}
        >
          <canvas
            ref={cakeCanvasRef}
            width={560}
            height={300}
            style={{ width: '100%', height: 270, display: 'block' }}
          />
        </div>

        {/* Blow Out & Mic Controls */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn btn-gold"
            style={{ flex: 1, minWidth: 160 }}
            onPointerDown={() => {
              blowingRef.current = true;
            }}
            onPointerUp={() => {
              blowingRef.current = false;
            }}
            onPointerLeave={() => {
              blowingRef.current = false;
            }}
          >
            <Wind size={16} />
            按住吹灭蜡烛许愿
          </button>
          <button
            className={`btn ${micActive ? 'btn-berry' : ''}`}
            onClick={toggleMic}
            title="使用真实麦克风吹气熄灭蜡烛"
          >
            {micActive ? <MicOff size={15} /> : <Mic size={15} />}
            {micActive ? '关闭麦克风' : '麦克风吹气'}
          </button>
          <button className="btn" onClick={handleRelight}>
            <Flame size={15} color="#f4b958" />
            重新点亮
          </button>
        </div>

        {/* Wish Input & Wish Jar */}
        <form onSubmit={handleSubmitWish} style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            style={{ flex: 1 }}
            value={wishDraft}
            onChange={(e) => setWishDraft(e.target.value)}
            placeholder={`写下 ${birthdayName} 的 12·24 生日愿望，封存并挂上圣诞树...`}
          />
          <button type="submit" className="btn btn-berry">
            <Sparkles size={15} />
            封存许愿
          </button>
        </form>

        <div
          style={{
            flex: 1,
            minHeight: 135,
            maxHeight: 200,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            paddingRight: 4,
          }}
        >
          {wishes.map((w) => (
            <div
              key={w.id}
              style={{
                padding: '10px 13px',
                borderRadius: 12,
                background: 'var(--bg-card)',
                border: '1px solid var(--border-soft)',
                fontSize: 13,
                lineHeight: 1.55,
              }}
            >
              <span style={{ color: 'var(--gold-light)', fontWeight: 600, marginRight: 8 }}>
                🕯️ {w.year}·12·24
              </span>
              <span style={{ userSelect: 'text' }}>{w.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* RIGHT: Switchable 12·24 Interactive Christmas Tree & Catch-Starlight Mini-Game */}
      <section className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className={`btn btn-sm ${rightTab === 'tree' ? 'btn-gold' : ''}`}
              onClick={() => setRightTab('tree')}
            >
              <TreePine size={15} />
              12·24 记忆圣诞树 ({ornaments.length})
            </button>
            <button
              className={`btn btn-sm ${rightTab === 'game' ? 'btn-gold' : ''}`}
              onClick={() => setRightTab('game')}
            >
              <Gamepad2 size={15} />
              星光接雪球小游戏
            </button>
          </div>
          <span className="badge badge-pine">
            <Trophy size={12} />
            最高分：{highScore}
          </span>
        </div>

        {rightTab === 'tree' ? (
          <>
            {/* Interactive Christmas Tree Canvas/SVG Stage */}
            <div
              onClick={handleTreeClick}
              style={{
                position: 'relative',
                height: 410,
                borderRadius: 16,
                background:
                  'radial-gradient(circle at 50% 24%, rgba(244, 185, 88, 0.16), rgba(7, 15, 28, 0.78) 68%)',
                border: placingMode ? '2px dashed var(--gold)' : '1px solid var(--border-warm)',
                overflow: 'hidden',
                cursor: placingMode ? 'crosshair' : 'default',
              }}
            >
              {/* Crisp Layered SVG Pine Tree */}
              <svg
                viewBox="0 0 440 420"
                style={{ width: '100%', height: '100%', position: 'absolute', inset: 0, pointerEvents: 'none' }}
              >
                {/* Snow ground */}
                <ellipse cx="220" cy="402" rx="185" ry="26" fill="rgba(245, 240, 232, 0.16)" />
                {/* Trunk */}
                <rect x="200" y="346" width="40" height="52" rx="6" fill="#4f2c1f" />
                {/* 4 Lush Pine Tiers */}
                <polygon points="220,56 144,162 296,162" fill="#245d48" />
                <polygon points="220,104 122,226 318,226" fill="#1e503e" />
                <polygon points="220,158 98,292 342,292" fill="#174233" />
                <polygon points="220,214 78,354 362,354" fill="#13362a" />

                {/* Golden Garland Ribbons */}
                <path d="M164 148 Q220 172 276 148" fill="none" stroke="#f4b958" strokeWidth="2.5" strokeOpacity="0.6" />
                <path d="M138 214 Q220 246 302 214" fill="none" stroke="#f4b958" strokeWidth="2.5" strokeOpacity="0.6" />
                <path d="M114 280 Q220 318 326 280" fill="none" stroke="#f4b958" strokeWidth="2.5" strokeOpacity="0.6" />

                {/* Top Star */}
                <polygon
                  points="220,18 228,40 251,40 232,53 239,74 220,61 201,74 208,53 189,40 212,40"
                  fill="#ffe599"
                  style={{ filter: 'drop-shadow(0 0 12px rgba(255, 224, 130, 0.85))' }}
                />
              </svg>

              {/* Interactive Ornaments rendered on top of the tree */}
              {ornaments.map((orn) => {
                const isSelected = selectedOrnament?.id === orn.id;
                return (
                  <button
                    key={orn.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedOrnament(orn);
                      soundEngine.playNote(76 + (orn.title.length % 7) * 2, 0.9, 0.45, 'musicbox');
                    }}
                    style={{
                      position: 'absolute',
                      left: `${orn.x * 100}%`,
                      top: `${orn.y * 100}%`,
                      transform: 'translate(-50%, -50%)',
                      width: orn.imageDataUrl ? 40 : 28,
                      height: orn.imageDataUrl ? 40 : 28,
                      borderRadius: '50%',
                      border: isSelected ? '2.5px solid #ffffff' : '2px solid rgba(255, 238, 195, 0.75)',
                      background: orn.imageDataUrl
                        ? `url(${orn.imageDataUrl}) center/cover`
                        : `radial-gradient(circle at 32% 30%, #ffffffaa, ${orn.color} 55%, #1d1510 100%)`,
                      boxShadow: isSelected
                        ? `0 0 22px #ffe49e, 0 0 12px ${orn.color}`
                        : `0 0 14px ${orn.color}99`,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      transition: 'transform 0.18s ease',
                    }}
                    title={orn.title}
                  >
                    {!orn.imageDataUrl &&
                      (orn.kind === 'focus' ? '⭐' : orn.kind === 'game' ? '🏆' : '🎁')}
                  </button>
                );
              })}

              {placingMode && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 10,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    padding: '5px 12px',
                    borderRadius: 999,
                    background: 'rgba(12, 22, 38, 0.9)',
                    border: '1px solid var(--gold)',
                    fontSize: 12,
                    color: 'var(--gold-light)',
                  }}
                >
                  点击圣诞树上任意位置挂上你的新挂件 ✨
                </div>
              )}
            </div>

            {/* Hang a new bauble + Ornament Inspector */}
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                value={quickOrnText}
                onChange={(e) => setQuickOrnText(e.target.value)}
                placeholder="输入挂件名字（例如：论文中稿纪念球）..."
              />
              <button
                className={`btn btn-sm ${placingMode ? 'btn-berry' : 'btn-pine'}`}
                onClick={() => setPlacingMode((p) => !p)}
              >
                {placingMode ? '取消放置' : '🎄 点击树枝挂上挂件'}
              </button>
            </div>

            {selectedOrnament && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '11px 14px',
                  borderRadius: 13,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                {selectedOrnament.imageDataUrl ? (
                  <img
                    src={selectedOrnament.imageDataUrl}
                    alt={selectedOrnament.title}
                    style={{
                      width: 62,
                      height: 46,
                      objectFit: 'cover',
                      borderRadius: 8,
                      border: '1px solid var(--gold)',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      background: selectedOrnament.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 18,
                      flexShrink: 0,
                    }}
                  >
                    {selectedOrnament.kind === 'focus'
                      ? '⭐'
                      : selectedOrnament.kind === 'game'
                        ? '🏆'
                        : '🎁'}
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--gold-light)' }}>
                    {selectedOrnament.title}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    {selectedOrnament.note || '一枚闪耀在 12·24 圣诞树上的珍贵记忆挂件。'}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          /* MINI-GAME ARENA */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 12, fontFamily: 'var(--font-mono)', fontSize: 14 }}>
                <span style={{ color: 'var(--gold-light)' }}>得分: {gameScore}</span>
                <span style={{ color: '#9be8c9' }}>连击: {gameCombo}×</span>
                <span style={{ color: '#ffadb9' }}>剩余: {gameTimeLeft}s</span>
              </div>
              <button className="btn btn-gold btn-sm" onClick={startMiniGame}>
                <Play size={14} />
                {gameRunning ? '重新开始' : '开始 45 秒音乐接星'}
              </button>
            </div>

            <div
              style={{
                position: 'relative',
                borderRadius: 16,
                overflow: 'hidden',
                border: '1px solid var(--border-warm)',
              }}
            >
              <canvas
                ref={gameCanvasRef}
                width={580}
                height={390}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  playerXRef.current = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
                }}
                style={{ width: '100%', height: 390, display: 'block', cursor: 'ew-resize' }}
              />
              {!gameRunning && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(6, 12, 24, 0.68)',
                    backdropFilter: 'blur(4px)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    padding: 24,
                    gap: 12,
                  }}
                >
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: 26, color: 'var(--gold-light)', fontWeight: 700 }}>
                    ❄️ 星光接雪球 · Catch the Starlight
                  </div>
                  <p style={{ fontSize: 13.5, color: 'var(--text-muted)', maxWidth: 390, lineHeight: 1.6 }}>
                    移动鼠标或按 ← / → 方向键操控 12·24 圣诞雪橇，接住掉落的星光 (+10)、礼盒 (+25)、生日蜡烛 (+40) 奏响八音盒连击旋律，躲开蓝色冰锥 (-15)！
                  </p>
                  {lastGameSummary && (
                    <div className="badge badge-gold" style={{ fontSize: 12.5, padding: '6px 12px' }}>
                      {lastGameSummary}
                    </div>
                  )}
                  <button className="btn btn-gold" onClick={startMiniGame}>
                    <Play size={16} />
                    开始游戏
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
