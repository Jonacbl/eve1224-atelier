import { AppPersistedState, TreeOrnament } from '../types';

const STORAGE_KEY = 'eve1224_atelier_state_v1';

const DEFAULT_ORNAMENTS: TreeOrnament[] = [
  {
    id: 'orn-seed-1',
    kind: 'wish',
    title: '12·24 平安夜生日快乐',
    note: '愿新的一岁，科研顺遂、灵感如雪花般轻盈降落，每天都有好听的旋律陪伴。',
    color: '#f4b958',
    x: 0.5,
    y: 0.34,
    createdAt: Date.now() - 86400000 * 3,
  },
  {
    id: 'orn-seed-2',
    kind: 'focus',
    title: '第一颗冬夜专注星',
    note: '完成一次专注番茄钟，就会在圣诞树上自动点亮一颗新的星光挂件。',
    color: '#e06377',
    x: 0.41,
    y: 0.52,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'orn-seed-3',
    kind: 'wish',
    title: '星光与好梦',
    note: '在霜花画室画出的小作品，也可以一键装框挂到这棵圣诞树上！',
    color: '#72d6b6',
    x: 0.59,
    y: 0.57,
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'orn-seed-4',
    kind: 'game',
    title: '平安夜初雪铃铛',
    note: '去玩一局「星光接雪球」，得分越高越能解锁金色纪念挂件。',
    color: '#8ab8ff',
    x: 0.46,
    y: 0.71,
    createdAt: Date.now() - 3600000,
  },
];

export const DEFAULT_STATE: AppPersistedState = {
  birthdayName: '12·24 寿星',
  tasks: [
    {
      id: 'task-1',
      title: '精读一篇核心论文并整理关键公式与灵感',
      category: 'paper',
      done: false,
      createdAt: Date.now() - 7200000,
    },
    {
      id: 'task-2',
      title: '复现实验脚本并记录对照组指标',
      category: 'experiment',
      done: false,
      createdAt: Date.now() - 3600000,
    },
    {
      id: 'task-3',
      title: '在 12 月 24 日前画一张专属平安夜生日贺卡',
      category: 'wish',
      done: false,
      createdAt: Date.now() - 1800000,
    },
  ],
  notes: `# 🕯️ 雪夜科研灵感手账\n\n- **今日核心问题**：\n- **关键直觉 / 猜想**：\n- **待验证实验**：\n\n> 「平安夜的雪落得很轻，慢慢思考，我们来日方长。」`,
  sessions: [],
  ornaments: DEFAULT_ORNAMENTS,
  wishes: [
    {
      id: 'wish-1',
      text: '愿 12 月 24 日的雪夜温暖明亮，所有认真走过的路都开出星光。',
      year: new Date().getFullYear(),
      createdAt: Date.now(),
    },
  ],
  savedMelodies: [],
  highScore: 0,
  ambient: {
    fireplace: 0,
    wind: 0,
    rain: 0,
    cafe: 0,
    clock: 0,
    chimes: 0,
  },
  snowIntensity: 0.75,
};

export function loadPersistedState(): AppPersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      ambient: {
        ...DEFAULT_STATE.ambient,
        ...(parsed.ambient ?? {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function savePersistedState(state: AppPersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors if very large images are stored
  }
}

export function getNextBirthdayCountdown(now: Date = new Date()) {
  const year = now.getFullYear();
  const isToday = now.getMonth() === 11 && now.getDate() === 24;
  let target = new Date(year, 11, 24, 0, 0, 0, 0);
  if (now.getTime() > target.getTime() && !isToday) {
    target = new Date(year + 1, 11, 24, 0, 0, 0, 0);
  }
  const diff = Math.max(0, target.getTime() - now.getTime());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { isToday, targetYear: target.getFullYear(), days, hours, minutes, seconds };
}
