import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Palette,
  Redo2,
  Snowflake,
  Sparkles,
  Trash2,
  TreePine,
  Undo2,
  Wand2,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

type BrushType = 'snowflake' | 'lights' | 'stardust' | 'pine' | 'watercolor' | 'aurora' | 'eraser';
type CanvasTemplate = 'midnight' | 'snowglobe' | 'tree' | 'card';

interface AtelierViewProps {
  birthdayName: string;
  onHangOnTree: (title: string, imageDataUrl: string, color: string) => void;
  onNotify: (msg: string) => void;
}

const BRUSHES: { id: BrushType; name: string; hint: string; emoji: string }[] = [
  { id: 'snowflake', name: '霜花对称笔', hint: '径向冰晶对称绽放', emoji: '❄️' },
  { id: 'lights', name: '彩灯串笔', hint: '随笔迹挂上发光圣诞灯', emoji: '✨' },
  { id: 'stardust', name: '流金星尘笔', hint: '烛光星点与光晕粒子', emoji: '🌟' },
  { id: 'pine', name: '冬日松枝笔', hint: '自然针叶与霜雪松枝', emoji: '🌲' },
  { id: 'watercolor', name: '柔和彩绘笔', hint: '通透水彩与插画涂鸦', emoji: '🖌️' },
  { id: 'aurora', name: '极光丝带笔', hint: '流动变色北极光笔触', emoji: '🌈' },
  { id: 'eraser', name: '擦除恢复', hint: '擦除回午夜画布底色', emoji: '🧽' },
];

const PALETTE = [
  '#ffe59e', // candle gold
  '#f4b958', // warm amber
  '#e86f81', // holly berry
  '#ff9eb5', // birthday rose
  '#7ee6c4', // aurora mint
  '#388668', // spruce pine
  '#9fd4ff', // frost ice
  '#ffffff', // pure snow
  '#c7a6ff', // winter lavender
  '#d4503b', // crimson velvet
];

const LIGHT_BULB_COLORS = ['#ffe399', '#ff7b8e', '#7ef2c8', '#8ec8ff', '#ffbe6b'];

export const AtelierView: React.FC<AtelierViewProps> = ({
  birthdayName,
  onHangOnTree,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const distAccumRef = useRef(0);
  const bulbIndexRef = useRef(0);
  const hueRef = useRef(155);

  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef(-1);

  const [brush, setBrush] = useState<BrushType>('snowflake');
  const [color, setColor] = useState('#ffe59e');
  const [size, setSize] = useState(6);
  const [opacity, setOpacity] = useState(0.92);
  const [symmetry, setSymmetry] = useState(6);
  const [template, setTemplate] = useState<CanvasTemplate>('snowglobe');
  const [greeting, setGreeting] = useState(`Merry Christmas Eve & Happy Birthday · 12·24`);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncHistoryFlags = () => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  };

  const pushSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const next = historyRef.current.slice(0, historyIdxRef.current + 1);
    next.push(snap);
    if (next.length > 26) next.shift();
    historyRef.current = next;
    historyIdxRef.current = next.length - 1;
    syncHistoryFlags();
  }, []);

  const paintBackground = useCallback(
    (tpl: CanvasTemplate) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;

      // Deep velvet midnight winter backdrop
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, w * 0.7);
      grad.addColorStop(0, '#162845');
      grad.addColorStop(0.55, '#0c182c');
      grad.addColorStop(1, '#070e1b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle background stars
      for (let i = 0; i < 65; i++) {
        const sx = ((i * 197) % 1000) / 1000 * w;
        const sy = ((i * 353) % 1000) / 1000 * h;
        const sr = 0.7 + (i % 3) * 0.55;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,180,0.42)' : 'rgba(200,230,255,0.35)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      if (tpl === 'snowglobe') {
        const cx = w / 2;
        const cy = h * 0.47;
        const r = Math.min(w, h) * 0.39;
        // Soft glass rim
        ctx.strokeStyle = 'rgba(244, 185, 88, 0.36)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // Inner glow ring
        ctx.strokeStyle = 'rgba(180, 224, 255, 0.16)';
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(cx, cy, r - 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Base plinth
        ctx.fillStyle = 'rgba(92, 46, 36, 0.65)';
        ctx.strokeStyle = 'rgba(244, 185, 88, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.56, cy + r * 0.85);
        ctx.lineTo(cx + r * 0.56, cy + r * 0.85);
        ctx.lineTo(cx + r * 0.68, cy + r * 1.12);
        ctx.quadraticCurveTo(cx, cy + r * 1.2, cx - r * 0.68, cy + r * 1.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 228, 161, 0.72)';
        ctx.font = '600 18px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('12 · 24  EVE ATELIER', cx, cy + r * 1.03);
      } else if (tpl === 'tree') {
        const cx = w / 2;
        ctx.strokeStyle = 'rgba(110, 212, 174, 0.28)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(cx, h * 0.12);
        ctx.lineTo(cx - w * 0.14, h * 0.36);
        ctx.lineTo(cx - w * 0.08, h * 0.36);
        ctx.lineTo(cx - w * 0.21, h * 0.6);
        ctx.lineTo(cx - w * 0.12, h * 0.6);
        ctx.lineTo(cx - w * 0.28, h * 0.84);
        ctx.lineTo(cx + w * 0.28, h * 0.84);
        ctx.lineTo(cx + w * 0.12, h * 0.6);
        ctx.lineTo(cx + w * 0.21, h * 0.6);
        ctx.lineTo(cx + w * 0.08, h * 0.36);
        ctx.lineTo(cx + w * 0.14, h * 0.36);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (tpl === 'card') {
        const pad = 28;
        ctx.strokeStyle = 'rgba(244, 185, 88, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
        ctx.strokeStyle = 'rgba(244, 185, 88, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(pad + 8, pad + 8, w - (pad + 8) * 2, h - (pad + 8) * 2);
      }
      ctx.restore();
    },
    []
  );

  // Initialize canvas once
  useEffect(() => {
    paintBackground('snowglobe');
    pushSnapshot();
  }, [paintBackground, pushSnapshot]);

  const handleSelectTemplate = (tpl: CanvasTemplate) => {
    setTemplate(tpl);
    paintBackground(tpl);
    pushSnapshot();
    if (tpl === 'snowflake' as unknown as CanvasTemplate) return;
    onNotify(`已切换画布底纹`);
  };

  const handleUndo = () => {
    if (historyIdxRef.current <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    historyIdxRef.current -= 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncHistoryFlags();
  };

  const handleRedo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    historyIdxRef.current += 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncHistoryFlags();
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const drawStar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    fill: string
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.28;
      const angle = (Math.PI * i) / 4;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawSegment = (x0: number, y0: number, x1: number, y1: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cx = canvas.width / 2;
    const cy = canvas.height * (template === 'snowglobe' ? 0.47 : 0.5);

    const dist = Math.hypot(x1 - x0, y1 - y0);
    distAccumRef.current += dist;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (brush === 'snowflake') {
      const folds = Math.max(1, symmetry);
      const dx0 = x0 - cx;
      const dy0 = y0 - cy;
      const dx1 = x1 - cx;
      const dy1 = y1 - cy;

      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, size * 0.55);
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;

      for (let i = 0; i < folds; i++) {
        const angle = (Math.PI * 2 * i) / folds;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const rx0 = cx + dx0 * cos - dy0 * sin;
        const ry0 = cy + dx0 * sin + dy0 * cos;
        const rx1 = cx + dx1 * cos - dy1 * sin;
        const ry1 = cy + dx1 * sin + dy1 * cos;

        ctx.beginPath();
        ctx.moveTo(rx0, ry0);
        ctx.lineTo(rx1, ry1);
        ctx.stroke();

        // Mirror reflection for crisp snowflake crystal symmetry
        if (folds >= 4) {
          const mx0 = cx + dx0 * cos + dy0 * sin;
          const my0 = cy + dx0 * sin - dy0 * cos;
          const mx1 = cx + dx1 * cos + dy1 * sin;
          const my1 = cy + dx1 * sin - dy1 * cos;
          ctx.beginPath();
          ctx.moveTo(mx0, my0);
          ctx.lineTo(mx1, my1);
          ctx.stroke();
        }
      }
    } else if (brush === 'lights') {
      // Draw warm dark green/copper string wire
      ctx.strokeStyle = 'rgba(205, 195, 165, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Spawn glowing Christmas bulb every ~34px
      const spacing = Math.max(24, size * 4.2);
      if (distAccumRef.current >= spacing) {
        distAccumRef.current = 0;
        const bulbColor = LIGHT_BULB_COLORS[bulbIndexRef.current % LIGHT_BULB_COLORS.length];
        bulbIndexRef.current += 1;

        const r = Math.max(4.5, size * 0.95);
        const halo = ctx.createRadialGradient(x1, y1, 1, x1, y1, r * 3.8);
        halo.addColorStop(0, bulbColor);
        halo.addColorStop(0.35, `${bulbColor}88`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x1, y1, r * 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fffdf5';
        ctx.beginPath();
        ctx.arc(x1, y1, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (brush === 'stardust') {
      const count = Math.max(2, Math.floor(dist / 5) + 1);
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const px = x0 + (x1 - x0) * t + (Math.random() - 0.5) * size * 4.5;
        const py = y0 + (y1 - y0) * t + (Math.random() - 0.5) * size * 4.5;
        const starR = 1.5 + Math.random() * (size * 1.15);
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
        if (Math.random() > 0.45) {
          drawStar(ctx, px, py, starR, Math.random() > 0.35 ? color : '#ffffff');
        } else {
          ctx.fillStyle = color;
          ctx.globalAlpha = opacity * (0.3 + Math.random() * 0.6);
          ctx.beginPath();
          ctx.arc(px, py, starR * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (brush === 'pine') {
      const angle = Math.atan2(y1 - y0, x1 - x0);
      const steps = Math.max(1, Math.floor(dist / 4));
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const px = x0 + (x1 - x0) * t;
        const py = y0 + (y1 - y0) * t;
        // Stem
        ctx.strokeStyle = '#3b2c20';
        ctx.lineWidth = Math.max(1.5, size * 0.25);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // Radiating pine needles
        const needleLen = size * 2.2 + Math.random() * size;
        for (const side of [-1, 1]) {
          const na = angle + side * (0.75 + Math.random() * 0.55);
          ctx.strokeStyle =
            Math.random() > 0.82
              ? '#e8f5ff' // frosted snow tip
              : Math.random() > 0.45
                ? '#2d6e52'
                : '#489974';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(na) * needleLen, py + Math.sin(na) * needleLen);
          ctx.stroke();
        }
      }
    } else if (brush === 'watercolor') {
      const steps = Math.max(1, Math.floor(dist / 3));
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const px = x0 + (x1 - x0) * t;
        const py = y0 + (y1 - y0) * t;
        const rad = size * 2.1;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = opacity * 0.16;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (brush === 'aurora') {
      hueRef.current = (hueRef.current + dist * 0.45) % 360;
      const strokeCol = `hsl(${hueRef.current}, 88%, 70%)`;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = size * 1.4;
      ctx.shadowColor = strokeCol;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (brush === 'eraser') {
      ctx.strokeStyle = '#0c182c';
      ctx.lineWidth = size * 3;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPosRef.current = pt;
    distAccumRef.current = 0;
    drawSegment(pt.x, pt.y, pt.x + 0.2, pt.y + 0.2);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPosRef.current) return;
    const pt = getCanvasPoint(e);
    drawSegment(lastPosRef.current.x, lastPosRef.current.y, pt.x, pt.y);
    lastPosRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPosRef.current = null;
    pushSnapshot();
  };

  // Auto-paint a magical procedural 12·24 snowflake bloom!
  const handleMagicSnowflakeBloom = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cx = canvas.width / 2;
    const cy = canvas.height * (template === 'snowglobe' ? 0.47 : 0.5);
    const radius = 90 + Math.random() * 75;
    const folds = 6;
    const col = color;

    ctx.save();
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.lineCap = 'round';
    for (let i = 0; i < folds; i++) {
      const a = (Math.PI * 2 * i) / folds;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(radius, 0);
      ctx.stroke();

      // Delicate side crystal branches
      for (const frac of [0.35, 0.58, 0.78]) {
        const bx = radius * frac;
        const blen = radius * (0.34 - frac * 0.22);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + blen * 0.65, blen * 0.75);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + blen * 0.65, -blen * 0.75);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    pushSnapshot();
    soundEngine.playNote(84, 1.2, 0.45, 'harp');
    soundEngine.playNote(91, 1.4, 0.4, 'musicbox', 0.08);
  };

  // Export High-Res Festive 12·24 Birthday Postcard PNG
  const handleExportPostcard = () => {
    const src = canvasRef.current;
    if (!src) return;
    const out = document.createElement('canvas');
    out.width = src.width + 80;
    out.height = src.height + 150;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    // Warm parchment/navy postcard card frame
    const bg = ctx.createLinearGradient(0, 0, out.width, out.height);
    bg.addColorStop(0, '#101d33');
    bg.addColorStop(1, '#09111f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, out.width, out.height);

    // Double gold border
    ctx.strokeStyle = '#f4b958';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, out.width - 36, out.height - 36);
    ctx.strokeStyle = 'rgba(244, 185, 88, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(26, 26, out.width - 52, out.height - 52);

    // Artwork
    ctx.drawImage(src, 40, 40);
    ctx.strokeStyle = 'rgba(255, 232, 175, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(40, 40, src.width, src.height);

    // Footer greeting & postmark stamp
    const footY = src.height + 86;
    ctx.fillStyle = '#ffe4a1';
    ctx.font = '600 24px Georgia, "Noto Serif SC", serif';
    ctx.textAlign = 'left';
    ctx.fillText(greeting || 'Merry Christmas Eve & Happy Birthday · 12·24', 44, footY);

    ctx.fillStyle = '#b6c2d4';
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillText(`For ${birthdayName} · Painted in Eve1224 Atelier`, 44, footY + 30);

    // Vintage circular postmark on right
    const sx = out.width - 92;
    const sy = src.height + 92;
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 99, 119, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffadb9';
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DEC 24', sx, sy - 2);
    ctx.font = '10px Consolas, monospace';
    ctx.fillText('EVE1224', sx, sy + 14);
    ctx.restore();

    const link = document.createElement('a');
    link.download = `eve1224-postcard-${Date.now()}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    soundEngine.playTaskChime();
    onNotify('已导出高清「12·24 平安夜生日贺卡」PNG！');
  };

  // Hang miniature framed artwork onto the 12·24 Christmas Tree!
  const handleHangArtworkOnTree = () => {
    const src = canvasRef.current;
    if (!src) return;
    const thumb = document.createElement('canvas');
    thumb.width = 160;
    thumb.height = 120;
    const tctx = thumb.getContext('2d');
    if (!tctx) return;
    tctx.drawImage(src, 0, 0, thumb.width, thumb.height);
    const dataUrl = thumb.toDataURL('image/jpeg', 0.78);
    onHangOnTree(`霜花画作 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`, dataUrl, color);
  };

  return (
    <div className="grid-atelier">
      {/* LEFT TOOLBOX */}
      <aside
        className="glass-panel warm"
        style={{ display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}
      >
        <div>
          <h2 className="section-heading" style={{ fontSize: 20 }}>
            <Palette size={19} color="#f4b958" />
            霜花与星光画室
          </h2>
          <p className="section-sub">六瓣冰晶对称 · 圣诞彩灯笔 · 贺卡导出</p>
        </div>

        {/* Brushes */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {BRUSHES.map((b) => (
            <button
              key={b.id}
              className="btn btn-sm"
              onClick={() => setBrush(b.id)}
              title={b.hint}
              style={{
                justifyContent: 'flex-start',
                padding: '7px 9px',
                background: brush === b.id ? 'var(--gold-dim)' : undefined,
                borderColor: brush === b.id ? 'var(--border-bright)' : undefined,
                color: brush === b.id ? 'var(--gold-light)' : undefined,
              }}
            >
              <span>{b.emoji}</span>
              <span style={{ fontSize: 12 }}>{b.name}</span>
            </button>
          ))}
        </div>

        {/* Symmetry folds for snowflake brush */}
        {brush === 'snowflake' && (
          <div style={{ background: 'var(--bg-card)', padding: '9px 11px', borderRadius: 12 }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 6 }}>
              雪花对称瓣数
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              {[1, 2, 6, 8, 12].map((n) => (
                <button
                  key={n}
                  className="btn btn-sm"
                  style={{
                    flex: 1,
                    padding: '4px 0',
                    background: symmetry === n ? 'var(--gold)' : undefined,
                    color: symmetry === n ? '#1f1406' : undefined,
                    fontWeight: symmetry === n ? 700 : 500,
                  }}
                  onClick={() => setSymmetry(n)}
                >
                  {n}×
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Color Swatches */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>冬日配色盘</span>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              style={{
                width: 26,
                height: 22,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
              }}
              title="自定义颜色"
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 7 }}>
            {PALETTE.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                style={{
                  height: 26,
                  borderRadius: 8,
                  background: c,
                  border: color === c ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.2)',
                  boxShadow: color === c ? `0 0 12px ${c}` : 'none',
                  cursor: 'pointer',
                }}
                title={c}
              />
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>笔触大小</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--gold-light)' }}>{size}px</span>
            </div>
            <input
              type="range"
              min={2}
              max={24}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </label>
          <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>透明度</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--gold-light)' }}>
                {Math.round(opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </label>
        </div>

        {/* Canvas Templates */}
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>画布底纹模板</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {[
              { id: 'snowglobe', label: '🔮 雪球框' },
              { id: 'tree', label: '🎄 圣诞树' },
              { id: 'card', label: '💌 贺卡框' },
              { id: 'midnight', label: '🌌 纯夜空' },
            ].map((t) => (
              <button
                key={t.id}
                className="btn btn-sm"
                onClick={() => handleSelectTemplate(t.id as CanvasTemplate)}
                style={{
                  borderColor: template === t.id ? 'var(--border-bright)' : undefined,
                  background: template === t.id ? 'var(--gold-dim)' : undefined,
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Magic quick generate */}
        <button className="btn btn-pine" onClick={handleMagicSnowflakeBloom}>
          <Wand2 size={15} />
          一键绽放结晶雪花
        </button>
      </aside>

      {/* RIGHT CANVAS STAGE */}
      <section
        className="glass-panel"
        style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}
      >
        {/* Top Action Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-sm" onClick={handleUndo} disabled={!canUndo} style={{ opacity: canUndo ? 1 : 0.45 }}>
              <Undo2 size={14} />
              撤销
            </button>
            <button className="btn btn-sm" onClick={handleRedo} disabled={!canRedo} style={{ opacity: canRedo ? 1 : 0.45 }}>
              <Redo2 size={14} />
              重做
            </button>
            <button
              className="btn btn-sm"
              onClick={() => {
                paintBackground(template);
                pushSnapshot();
              }}
            >
              <Trash2 size={14} />
              清空重画
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, justifyContent: 'flex-end' }}>
            <input
              className="input"
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              placeholder="贺卡寄语..."
              style={{ maxWidth: 270, width: '100%', padding: '6px 10px', fontSize: 12.5 }}
            />
            <button className="btn btn-sm btn-berry" onClick={handleHangArtworkOnTree}>
              <TreePine size={14} />
              挂上圣诞树
            </button>
            <button className="btn btn-sm btn-gold" onClick={handleExportPostcard}>
              <Download size={14} />
              导出 12·24 贺卡 PNG
            </button>
          </div>
        </div>

        {/* Interactive Drawing Canvas */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(4, 9, 18, 0.5)',
            borderRadius: 16,
            border: '1px solid var(--border-warm)',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <canvas
            ref={canvasRef}
            width={1040}
            height={660}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              cursor: brush === 'eraser' ? 'cell' : 'crosshair',
              touchAction: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              right: 14,
              fontSize: 11.5,
              color: 'rgba(255, 232, 175, 0.65)',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            {brush === 'snowflake' ? <Snowflake size={12} /> : brush === 'eraser' ? <Eraser size={12} /> : <Sparkles size={12} />}
            当前画笔：{BRUSHES.find((b) => b.id === brush)?.name}
          </div>
        </div>
      </section>
    </div>
  );
};
