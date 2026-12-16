import React, { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';

interface WinterBackgroundProps {
  snowIntensity: number;
  fireworkTrigger: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  opacity: number;
  phase: number;
  layer: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  warm: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export const WinterBackground: React.FC<WinterBackgroundProps> = ({
  snowIntensity,
  fireworkTrigger,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });
  const intensityRef = useRef(snowIntensity);

  useEffect(() => {
    intensityRef.current = snowIntensity;
  }, [snowIntensity]);

  // Spawn golden & crimson holiday fireworks whenever triggered
  useEffect(() => {
    if (fireworkTrigger <= 0) return;
    const canvas = canvasRef.current;
    const w = canvas ? canvas.width : window.innerWidth;
    const h = canvas ? canvas.height : window.innerHeight;
    const palette = ['#ffe39c', '#f4b958', '#ff8599', '#7ef2c8', '#a3d5ff', '#ffffff'];

    for (let burst = 0; burst < 4; burst++) {
      const cx = w * (0.18 + Math.random() * 0.64);
      const cy = h * (0.14 + Math.random() * 0.36);
      const color = palette[burst % palette.length];
      for (let i = 0; i < 42; i++) {
        const angle = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.2;
        const speed = 1.4 + Math.random() * 4.2;
        sparksRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          life: 0,
          maxLife: 62 + Math.random() * 44,
          color: Math.random() > 0.3 ? color : '#fff4d1',
          size: 1.6 + Math.random() * 2.4,
        });
      }
    }
  }, [fireworkTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleMouse = (e: MouseEvent) => {
      mouseRef.current = {
        x: e.clientX / Math.max(1, width),
        y: e.clientY / Math.max(1, height),
      };
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouse);

    // Stars
    const stars: Star[] = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.68,
      r: 0.7 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.02,
      warm: Math.random() > 0.55,
    }));

    // Multi-layer Snowflakes
    const flakes: Snowflake[] = Array.from({ length: 150 }, (_, idx) => {
      const layer = idx % 3;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: layer === 0 ? 1.1 + Math.random() * 1.4 : layer === 1 ? 2.0 + Math.random() * 2.0 : 3.2 + Math.random() * 2.8,
        speedY: layer === 0 ? 0.3 + Math.random() * 0.45 : layer === 1 ? 0.6 + Math.random() * 0.7 : 1.0 + Math.random() * 0.9,
        speedX: (Math.random() - 0.5) * 0.4,
        opacity: layer === 0 ? 0.28 + Math.random() * 0.3 : layer === 1 ? 0.5 + Math.random() * 0.35 : 0.25 + Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2,
        layer,
      };
    });

    // Generate static pine mountain ridge offsets
    const pines = Array.from({ length: 34 }, (_, i) => ({
      x: (i / 33) * 1.06 - 0.03,
      h: 48 + Math.sin(i * 1.7) * 24 + (i % 3) * 14,
      w: 28 + (i % 4) * 9,
    }));

    let t = 0;

    const render = () => {
      t += 0.014;
      const energy = soundEngine.getEnergyLevel();

      // 1. Deep Winter Midnight Sky Gradient
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#050b14');
      sky.addColorStop(0.48, '#0c1a30');
      sky.addColorStop(0.84, '#152942');
      sky.addColorStop(1, '#1d2638');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft Aurora Borealis Ribbons (react gently to music energy)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const auroraAlpha = 0.09 + energy * 0.14;
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        const baseY = height * (0.16 + band * 0.085);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= width; x += 36) {
          const wave =
            Math.sin(x * 0.0028 + t * (0.65 + band * 0.2) + band * 1.7) * (36 + energy * 34) +
            Math.cos(x * 0.006 - t * 0.4) * 18;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(width, baseY + 130);
        ctx.lineTo(0, baseY + 130);
        ctx.closePath();

        const grad = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 120);
        if (band === 0) {
          grad.addColorStop(0, `rgba(82, 206, 168, ${auroraAlpha})`);
          grad.addColorStop(1, 'rgba(82, 206, 168, 0)');
        } else if (band === 1) {
          grad.addColorStop(0, `rgba(244, 185, 88, ${auroraAlpha * 0.72})`);
          grad.addColorStop(1, 'rgba(244, 185, 88, 0)');
        } else {
          grad.addColorStop(0, `rgba(224, 112, 146, ${auroraAlpha * 0.62})`);
          grad.addColorStop(1, 'rgba(224, 112, 146, 0)');
        }
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.restore();

      // 3. Warm candle glow at bottom corners
      const glowRadius = Math.max(width, height) * (0.36 + energy * 0.06);
      const warmGlow = ctx.createRadialGradient(
        width * 0.14,
        height * 0.96,
        10,
        width * 0.14,
        height * 0.96,
        glowRadius
      );
      warmGlow.addColorStop(0, `rgba(244, 174, 72, ${0.14 + Math.sin(t * 3.1) * 0.015})`);
      warmGlow.addColorStop(1, 'rgba(244, 174, 72, 0)');
      ctx.fillStyle = warmGlow;
      ctx.fillRect(0, 0, width, height);

      // 4. Twinkling Stars
      for (const s of stars) {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.5 * s.speed * 40 + s.phase));
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.warm
          ? `rgba(255, 232, 175, ${twinkle * 0.85})`
          : `rgba(216, 236, 255, ${twinkle * 0.75})`;
        ctx.fill();
      }

      // 5. Distant Snowy Pine Forest Silhouette
      ctx.fillStyle = 'rgba(7, 15, 27, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (const p of pines) {
        const px = p.x * width;
        const base = height - 10;
        ctx.lineTo(px - p.w, base);
        ctx.lineTo(px, base - p.h);
        ctx.lineTo(px + p.w, base);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      // 6. Multi-layer Snowfall reacting softly to mouse breeze
      const activeCount = Math.floor(flakes.length * intensityRef.current);
      const breeze = (mouseRef.current.x - 0.5) * 1.1;
      for (let i = 0; i < activeCount; i++) {
        const f = flakes[i];
        f.y += f.speedY * (0.75 + intensityRef.current * 0.5);
        f.x += f.speedX + Math.sin(t * 1.4 + f.phase) * 0.45 + breeze * (0.3 + f.layer * 0.35);

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 12) f.x = -12;
        if (f.x < -12) f.x = width + 12;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(250, 248, 242, ${f.opacity})`;
        ctx.fill();
      }

      // 7. Celebration Firework Sparks
      if (sparksRef.current.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        sparksRef.current = sparksRef.current.filter((sp) => {
          sp.life += 1;
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.045;
          sp.vx *= 0.985;
          const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
          if (alpha <= 0) return false;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size * alpha + 0.5, 0, Math.PI * 2);
          ctx.fillStyle = sp.color;
          ctx.globalAlpha = alpha;
          ctx.fill();
          return true;
        });
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouse);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
};
