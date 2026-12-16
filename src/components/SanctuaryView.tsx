import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Clock,
  BookOpen,
  FlaskConical,
  PenTool,
  Gift,
  Music,
} from 'lucide-react';
import { FocusSessionRecord, ResearchTask, TaskCategory } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface SanctuaryViewProps {
  // Timer lifted into App so it keeps ticking across rooms!
  timerSecondsLeft: number;
  timerTotalSeconds: number;
  timerRunning: boolean;
  timerLabel: string;
  onSetTimerPreset: (minutes: number, label: string) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onSetTimerLabel: (label: string) => void;
  onCompleteTimerNow: () => void;

  // Research data
  tasks: ResearchTask[];
  onAddTask: (title: string, category: TaskCategory) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  notes: string;
  onChangeNotes: (notes: string) => void;
  sessions: FocusSessionRecord[];

  // Countdown & Atmosphere
  countdown: {
    isToday: boolean;
    targetYear: number;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  };
  birthdayName: string;
  onChangeBirthdayName: (name: string) => void;
  onTriggerCelebration: () => void;
  onQuickScene: (scene: 'study' | 'rain' | 'birthday') => void;
  onNotify: (msg: string) => void;
}

const PRESETS = [
  { minutes: 25, label: '论文精读 · 25m' },
  { minutes: 50, label: '深度推导 · 50m' },
  { minutes: 90, label: '实验马拉松 · 90m' },
  { minutes: 5, label: '热可可小憩 · 5m' },
];

const CATEGORY_META: Record<
  TaskCategory,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  paper: { label: '论文', badgeClass: 'badge-ice', icon: <BookOpen size={11} /> },
  experiment: { label: '实验', badgeClass: 'badge-pine', icon: <FlaskConical size={11} /> },
  writing: { label: '写作', badgeClass: 'badge-gold', icon: <PenTool size={11} /> },
  wish: { label: '愿望', badgeClass: 'badge-berry', icon: <Gift size={11} /> },
};

function formatMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SanctuaryView: React.FC<SanctuaryViewProps> = ({
  timerSecondsLeft,
  timerTotalSeconds,
  timerRunning,
  timerLabel,
  onSetTimerPreset,
  onToggleTimer,
  onResetTimer,
  onSetTimerLabel,
  onCompleteTimerNow,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  notes,
  onChangeNotes,
  sessions,
  countdown,
  birthdayName,
  onChangeBirthdayName,
  onTriggerCelebration,
  onQuickScene,
  onNotify,
}) => {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newCategory, setNewCategory] = useState<TaskCategory>('paper');
  const [filterCat, setFilterCat] = useState<TaskCategory | 'all'>('all');

  const progress = timerTotalSeconds > 0 ? 1 - timerSecondsLeft / timerTotalSeconds : 0;
  const waxHeight = Math.max(28, 128 * (1 - progress * 0.72));
  const waxTopY = 178 - waxHeight;

  const todayMinutes = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return sessions
      .filter((s) => s.completedAt >= startOfDay.getTime())
      .reduce((acc, s) => acc + s.minutes, 0);
  }, [sessions]);

  const filteredTasks = useMemo(() => {
    if (filterCat === 'all') return tasks;
    return tasks.filter((t) => t.category === filterCat);
  }, [tasks, filterCat]);

  const doneCount = tasks.filter((t) => t.done).length;

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    onAddTask(trimmed, newCategory);
    setNewTaskTitle('');
    soundEngine.playNote(79, 0.5, 0.35, 'musicbox');
  };

  const handleExportMarkdown = () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const content = `${notes}\n\n---\n_Exported from Eve1224 Atelier on ${dateStr}_\n`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eve1224-research-notes-${dateStr}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('已导出 Markdown 灵感手账 (.md)');
  };

  const handleInsertTimestamp = () => {
    const now = new Date();
    const stamp = `\n### ${now.toLocaleDateString('zh-CN')} ${now.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    })}\n- `;
    onChangeNotes(notes + stamp);
  };

  return (
    <div className="grid-sanctuary">
      {/* LEFT: Candlelit Research Focus Timer */}
      <section className="glass-panel warm" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <h2 className="section-heading">
            <Flame size={20} color="#f4b958" />
            烛光科研专注钟
          </h2>
          <p className="section-sub">蜡烛随专注进度缓缓燃烧 · 完成后自动为圣诞树点亮一颗星</p>
        </div>

        {/* Animated Wax Candle Visual */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '10px 0 4px',
            background: 'radial-gradient(circle at 50% 34%, rgba(244, 185, 88, 0.14), transparent 68%)',
            borderRadius: 16,
          }}
        >
          <svg width="210" height="205" viewBox="0 0 210 205">
            <defs>
              <radialGradient id="flameGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffe79e" stopOpacity={timerRunning ? 0.8 : 0.35} />
                <stop offset="55%" stopColor="#f49d37" stopOpacity={timerRunning ? 0.28 : 0.08} />
                <stop offset="100%" stopColor="#f49d37" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="waxGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#e8dac0" />
                <stop offset="45%" stopColor="#fff7e8" />
                <stop offset="100%" stopColor="#cbb694" />
              </linearGradient>
              <linearGradient id="plateGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#694228" />
                <stop offset="50%" stopColor="#b57a45" />
                <stop offset="100%" stopColor="#5a3620" />
              </linearGradient>
            </defs>

            {/* Candlelight halo */}
            <circle cx="105" cy={waxTopY - 22} r={timerRunning ? 62 : 34} fill="url(#flameGlow)" />

            {/* Golden Brass Holder Plate */}
            <ellipse cx="105" cy="182" rx="64" ry="12" fill="url(#plateGrad)" stroke="#f4b958" strokeOpacity="0.45" />
            <ellipse cx="105" cy="179" rx="46" ry="7" fill="#3a2315" opacity="0.65" />

            {/* Holly leaves & berries on holder */}
            <ellipse cx="62" cy="179" rx="12" ry="5" transform="rotate(-18 62 179)" fill="#2d6e53" />
            <ellipse cx="148" cy="179" rx="12" ry="5" transform="rotate(18 148 179)" fill="#2d6e53" />
            <circle cx="72" cy="181" r="3.6" fill="#d94e65" />
            <circle cx="77" cy="177" r="3.2" fill="#e86f81" />
            <circle cx="138" cy="181" r="3.6" fill="#d94e65" />

            {/* Candle Body (melts smoothly as progress grows) */}
            <rect x="75" y={waxTopY} width="60" height={waxHeight} rx="8" fill="url(#waxGrad)" />
            {/* Festive crimson ribbon stripe */}
            {waxHeight > 44 && (
              <rect
                x="75"
                y={waxTopY + waxHeight * 0.55}
                width="60"
                height="9"
                fill="#c9485b"
                opacity="0.72"
              />
            )}
            {/* Melted wax drips */}
            <path
              d={`M82 ${waxTopY + 3} Q85 ${waxTopY + 18} 89 ${waxTopY + 12} Q92 ${waxTopY + 24} 96 ${waxTopY + 6}`}
              fill="#fff7e8"
              opacity="0.85"
            />
            <ellipse cx="105" cy={waxTopY + 2} rx="30" ry="6" fill="#fffaf0" />

            {/* Wick */}
            <line x1="105" y1={waxTopY + 2} x2="105" y2={waxTopY - 10} stroke="#2a1d15" strokeWidth="2.4" />

            {/* Flame */}
            <g
              style={{
                transformOrigin: `105px ${waxTopY - 10}px`,
                animation: timerRunning ? 'softPulse 1.4s ease-in-out infinite' : 'none',
              }}
            >
              <path
                d={`M105 ${waxTopY - 38} C116 ${waxTopY - 24}, 115 ${waxTopY - 11}, 105 ${waxTopY - 9} C95 ${waxTopY - 11}, 94 ${waxTopY - 24}, 105 ${waxTopY - 38} Z`}
                fill={timerRunning ? '#ffaa3b' : '#d69747'}
                opacity={timerRunning ? 0.96 : 0.55}
              />
              <path
                d={`M105 ${waxTopY - 29} C110 ${waxTopY - 21}, 110 ${waxTopY - 13}, 105 ${waxTopY - 11} C100 ${waxTopY - 13}, 100 ${waxTopY - 21}, 105 ${waxTopY - 29} Z`}
                fill="#fff6cc"
                opacity={timerRunning ? 1 : 0.5}
              />
            </g>
          </svg>

          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 40,
              fontWeight: 600,
              letterSpacing: '0.04em',
              color: 'var(--snow)',
              textShadow: '0 0 24px rgba(244, 185, 88, 0.35)',
              marginTop: -6,
            }}
          >
            {formatMMSS(timerSecondsLeft)}
          </div>
          <input
            className="input"
            value={timerLabel}
            onChange={(e) => onSetTimerLabel(e.target.value)}
            placeholder="本次专注目标..."
            style={{
              width: '88%',
              textAlign: 'center',
              fontSize: 12.5,
              padding: '6px 10px',
              marginTop: 8,
            }}
          />
        </div>

        {/* Presets */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              className="btn btn-sm"
              onClick={() => onSetTimerPreset(p.minutes, p.label)}
              style={{
                borderColor:
                  timerTotalSeconds === p.minutes * 60 ? 'rgba(244, 185, 88, 0.55)' : undefined,
                background:
                  timerTotalSeconds === p.minutes * 60 ? 'rgba(244, 185, 88, 0.14)' : undefined,
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-gold" style={{ flex: 1 }} onClick={onToggleTimer}>
            {timerRunning ? <Pause size={15} /> : <Play size={15} />}
            {timerRunning ? '暂停燃烛' : '点燃专注'}
          </button>
          <button className="btn btn-icon" onClick={onResetTimer} title="重置计时">
            <RotateCcw size={15} />
          </button>
          <button
            className="btn btn-sm"
            onClick={onCompleteTimerNow}
            title="立即完成本次专注并收获一颗圣诞树星光挂件"
          >
            <Sparkles size={14} color="#f4b958" />
            点亮
          </button>
        </div>

        {/* Stats Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            marginTop: 'auto',
            paddingTop: 10,
            borderTop: '1px solid var(--border-soft)',
          }}
        >
          <div style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: 12 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>今日专注时长</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, color: 'var(--gold-light)', marginTop: 2 }}>
              {todayMinutes} <span style={{ fontSize: 12 }}>min</span>
            </div>
          </div>
          <div style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: 12 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>已收获专注星</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, color: '#9be8c9', marginTop: 2 }}>
              {sessions.length} <span style={{ fontSize: 12 }}>颗</span>
            </div>
          </div>
        </div>
      </section>

      {/* MIDDLE: Research Task Queue & One-Click Study Atmosphere */}
      <section className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <h2 className="section-heading">科研待办与冬日清单</h2>
            <p className="section-sub">
              已完成 {doneCount} / {tasks.length} 项 · 勾选即伴随清脆八音盒提示音
            </p>
          </div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {(['all', 'paper', 'experiment', 'writing', 'wish'] as const).map((cat) => (
              <button
                key={cat}
                className="btn btn-sm"
                onClick={() => setFilterCat(cat)}
                style={{
                  padding: '4px 9px',
                  background: filterCat === cat ? 'var(--gold-dim)' : undefined,
                  borderColor: filterCat === cat ? 'var(--border-bright)' : undefined,
                  color: filterCat === cat ? 'var(--gold-light)' : undefined,
                }}
              >
                {cat === 'all' ? '全部' : CATEGORY_META[cat].label}
              </button>
            ))}
          </div>
        </div>

        {/* Add Task Form */}
        <form onSubmit={handleAddTaskSubmit} style={{ display: 'flex', gap: 8 }}>
          <select
            className="select"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as TaskCategory)}
            style={{ width: 92 }}
          >
            <option value="paper">📄 论文</option>
            <option value="experiment">🧪 实验</option>
            <option value="writing">✍️ 写作</option>
            <option value="wish">🎁 愿望</option>
          </select>
          <input
            className="input"
            style={{ flex: 1 }}
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="写下今天要攻克的论文、实验或 12·24 小愿望..."
          />
          <button type="submit" className="btn btn-gold">
            <Plus size={15} />
            添加
          </button>
        </form>

        {/* Task List */}
        <div
          style={{
            flex: 1,
            minHeight: 220,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            paddingRight: 4,
          }}
        >
          {filteredTasks.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '40px 16px',
                color: 'var(--text-dim)',
                fontSize: 13.5,
              }}
            >
              雪夜安静无声，还没有待办事项，先喝口热饮或添一条新计划吧。
            </div>
          ) : (
            filteredTasks.map((task) => {
              const meta = CATEGORY_META[task.category];
              return (
                <div
                  key={task.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 13,
                    background: task.done ? 'rgba(255,255,255,0.03)' : 'var(--bg-card)',
                    border: '1px solid var(--border-soft)',
                    transition: 'all 0.18s ease',
                  }}
                >
                  <button
                    className="btn-ghost"
                    onClick={() => onToggleTask(task.id)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      color: task.done ? '#7de3bc' : 'var(--text-muted)',
                      display: 'flex',
                    }}
                    title="切换完成状态"
                  >
                    {task.done ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                  </button>
                  <span className={`badge ${meta.badgeClass}`}>
                    {meta.icon}
                    {meta.label}
                  </span>
                  <span
                    style={{
                      flex: 1,
                      fontSize: 13.5,
                      color: task.done ? 'var(--text-dim)' : 'var(--text-main)',
                      textDecoration: task.done ? 'line-through' : 'none',
                      userSelect: 'text',
                    }}
                  >
                    {task.title}
                  </span>
                  <button
                    className="btn btn-ghost btn-icon"
                    style={{ width: 28, height: 28 }}
                    onClick={() => onDeleteTask(task.id)}
                    title="删除"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Quick Atmosphere Bar */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(10, 18, 32, 0.62)',
            border: '1px solid var(--border-soft)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: 'var(--gold-light)' }}>
            <Music size={15} />
            一键切换雪夜白噪音与伴奏：
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button className="btn btn-sm" onClick={() => onQuickScene('study')}>
              🔥 壁炉 + 雪落Lo-Fi
            </button>
            <button className="btn btn-sm" onClick={() => onQuickScene('rain')}>
              🌧️ 冬雨 + 挂钟思考
            </button>
            <button className="btn btn-sm btn-berry" onClick={() => onQuickScene('birthday')}>
              🎂 12·24 平安夜庆生
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT: 12·24 Birthday Card + Research Markdown Scratchpad */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* 12·24 Countdown Card */}
        <section
          className="glass-panel warm"
          style={{
            background:
              'linear-gradient(145deg, rgba(58, 25, 42, 0.66) 0%, rgba(16, 30, 52, 0.85) 65%)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="badge badge-berry">🎄 12月24日 · 平安夜诞辰</span>
            <input
              className="input"
              value={birthdayName}
              onChange={(e) => onChangeBirthdayName(e.target.value)}
              style={{
                width: 108,
                padding: '3px 8px',
                fontSize: 12,
                textAlign: 'right',
                background: 'rgba(0,0,0,0.25)',
              }}
              title="自定义你的称呼"
            />
          </div>

          <div style={{ marginTop: 12 }}>
            {countdown.isToday ? (
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 24, color: 'var(--gold-light)', fontWeight: 700 }}>
                ✨ 今天是 12 月 24 日！生日快乐 & 平安夜快乐！
              </div>
            ) : (
              <>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  距离 {countdown.targetYear} 年 12 月 24 日平安夜生日还有
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: 8,
                    marginTop: 10,
                  }}
                >
                  {[
                    { v: countdown.days, u: '天' },
                    { v: countdown.hours, u: '时' },
                    { v: countdown.minutes, u: '分' },
                    { v: countdown.seconds, u: '秒' },
                  ].map((item) => (
                    <div
                      key={item.u}
                      style={{
                        background: 'rgba(6, 12, 22, 0.55)',
                        border: '1px solid var(--border-warm)',
                        borderRadius: 11,
                        padding: '8px 4px',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 21,
                          fontWeight: 600,
                          color: 'var(--gold-light)',
                        }}
                      >
                        {String(item.v).padStart(2, '0')}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.u}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            className="btn btn-gold"
            style={{ width: '100%', marginTop: 12 }}
            onClick={onTriggerCelebration}
          >
            <Sparkles size={15} />
            提前点燃 12·24 诞辰烟花与八音盒
          </button>
        </section>

        {/* Research Scratchpad */}
        <section
          className="glass-panel"
          style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 270 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <h3 className="section-heading" style={{ fontSize: 18 }}>
                灵感手账 (Markdown)
              </h3>
              <p className="section-sub">自动本地保存 · 随时导出</p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button className="btn btn-sm" onClick={handleInsertTimestamp} title="插入当前时间">
                <Clock size={13} />
              </button>
              <button className="btn btn-sm btn-pine" onClick={handleExportMarkdown}>
                <Download size={13} />
                导出 .md
              </button>
            </div>
          </div>

          <textarea
            className="textarea"
            style={{
              flex: 1,
              width: '100%',
              fontFamily: 'var(--font-mono)',
              fontSize: 12.5,
            }}
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="记录论文推导、代码灵感或冬日随笔..."
          />
        </section>
      </div>
    </div>
  );
};
