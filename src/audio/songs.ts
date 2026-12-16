import { BuiltinTrack, SynthTimbre } from '../types';

export interface SongEvent {
  beat: number;
  midi: number;
  duration: number; // beats
  velocity?: number;
  timbre?: SynthTimbre;
}

export interface BuiltinSongData extends BuiltinTrack {
  totalBeats: number;
  events: SongEvent[];
}

// Helper to add chord arpeggio or warm accompaniment
function chord(
  beat: number,
  midis: number[],
  duration: number,
  velocity = 0.28,
  timbre: SynthTimbre = 'piano',
  spread = 0.06
): SongEvent[] {
  return midis.map((midi, i) => ({
    beat: beat + i * spread,
    midi,
    duration,
    velocity,
    timbre,
  }));
}

// 1. 12·24 Birthday × Silent Night Medley (in C major / F major warmth)
const eveBirthdayEvents: SongEvent[] = [
  // Part A: Happy Birthday Music Box (3/4 feel mapped in beats, 24 beats)
  // Phrase 1: G4 G4 A4 G4 C5 B4
  { beat: 0, midi: 67, duration: 0.7, velocity: 0.72, timbre: 'musicbox' },
  { beat: 0.75, midi: 67, duration: 0.3, velocity: 0.65, timbre: 'musicbox' },
  { beat: 1, midi: 69, duration: 1.0, velocity: 0.78, timbre: 'musicbox' },
  { beat: 2, midi: 67, duration: 1.0, velocity: 0.75, timbre: 'musicbox' },
  { beat: 3, midi: 72, duration: 1.0, velocity: 0.85, timbre: 'musicbox' },
  { beat: 4, midi: 71, duration: 2.0, velocity: 0.78, timbre: 'musicbox' },
  ...chord(1, [48, 55, 64], 3.0, 0.25, 'piano'),
  ...chord(4, [43, 55, 59, 62], 2.5, 0.25, 'piano'),

  // Phrase 2: G4 G4 A4 G4 D5 C5
  { beat: 6, midi: 67, duration: 0.7, velocity: 0.72, timbre: 'musicbox' },
  { beat: 6.75, midi: 67, duration: 0.3, velocity: 0.65, timbre: 'musicbox' },
  { beat: 7, midi: 69, duration: 1.0, velocity: 0.78, timbre: 'musicbox' },
  { beat: 8, midi: 67, duration: 1.0, velocity: 0.75, timbre: 'musicbox' },
  { beat: 9, midi: 74, duration: 1.0, velocity: 0.85, timbre: 'musicbox' },
  { beat: 10, midi: 72, duration: 2.0, velocity: 0.82, timbre: 'musicbox' },
  ...chord(7, [43, 55, 62, 65], 3.0, 0.25, 'piano'),
  ...chord(10, [48, 55, 60, 64], 2.5, 0.26, 'piano'),

  // Phrase 3: G4 G4 G5 E5 C5 B4 A4
  { beat: 12, midi: 67, duration: 0.7, velocity: 0.74, timbre: 'musicbox' },
  { beat: 12.75, midi: 67, duration: 0.3, velocity: 0.68, timbre: 'musicbox' },
  { beat: 13, midi: 79, duration: 1.0, velocity: 0.9, timbre: 'musicbox' },
  { beat: 14, midi: 76, duration: 1.0, velocity: 0.82, timbre: 'musicbox' },
  { beat: 15, midi: 72, duration: 1.0, velocity: 0.78, timbre: 'musicbox' },
  { beat: 16, midi: 71, duration: 1.0, velocity: 0.75, timbre: 'musicbox' },
  { beat: 17, midi: 69, duration: 1.8, velocity: 0.78, timbre: 'musicbox' },
  ...chord(13, [48, 55, 64, 67], 2.8, 0.26, 'harp'),
  ...chord(16, [45, 53, 60, 65], 2.8, 0.26, 'harp'),

  // Phrase 4: F5 F5 E5 C5 D5 C5
  { beat: 18.5, midi: 77, duration: 0.6, velocity: 0.8, timbre: 'musicbox' },
  { beat: 19.1, midi: 77, duration: 0.4, velocity: 0.72, timbre: 'musicbox' },
  { beat: 19.5, midi: 76, duration: 1.0, velocity: 0.82, timbre: 'musicbox' },
  { beat: 20.5, midi: 72, duration: 1.0, velocity: 0.78, timbre: 'musicbox' },
  { beat: 21.5, midi: 74, duration: 1.0, velocity: 0.82, timbre: 'musicbox' },
  { beat: 22.5, midi: 72, duration: 2.5, velocity: 0.88, timbre: 'musicbox' },
  ...chord(19.5, [48, 55, 64], 2.0, 0.24, 'piano'),
  ...chord(21.5, [43, 55, 59, 62], 1.2, 0.24, 'piano'),
  ...chord(22.5, [48, 55, 60, 64, 72], 3.0, 0.28, 'harp', 0.1),

  // Part B: Silent Night dreamy bridge (beats 26..48)
  // G4. A4 G4 E4. | G4. A4 G4 E4.
  { beat: 26, midi: 67, duration: 1.5, velocity: 0.72, timbre: 'musicbox' },
  { beat: 27.5, midi: 69, duration: 0.5, velocity: 0.65, timbre: 'musicbox' },
  { beat: 28, midi: 67, duration: 1.0, velocity: 0.7, timbre: 'musicbox' },
  { beat: 29, midi: 64, duration: 2.8, velocity: 0.72, timbre: 'musicbox' },
  ...chord(26, [48, 55, 60, 64], 5.5, 0.22, 'synth', 0.12),

  { beat: 32, midi: 67, duration: 1.5, velocity: 0.72, timbre: 'musicbox' },
  { beat: 33.5, midi: 69, duration: 0.5, velocity: 0.65, timbre: 'musicbox' },
  { beat: 34, midi: 67, duration: 1.0, velocity: 0.7, timbre: 'musicbox' },
  { beat: 35, midi: 64, duration: 2.8, velocity: 0.72, timbre: 'musicbox' },
  ...chord(32, [45, 52, 60, 64], 5.5, 0.22, 'synth', 0.12),

  // D5 D5 B4. | C5 C5 G4.
  { beat: 38, midi: 74, duration: 1.8, velocity: 0.78, timbre: 'musicbox' },
  { beat: 40, midi: 74, duration: 1.0, velocity: 0.72, timbre: 'musicbox' },
  { beat: 41, midi: 71, duration: 2.8, velocity: 0.75, timbre: 'musicbox' },
  ...chord(38, [43, 50, 59, 62], 5.5, 0.24, 'harp', 0.12),

  { beat: 44, midi: 72, duration: 1.8, velocity: 0.8, timbre: 'musicbox' },
  { beat: 46, midi: 72, duration: 1.0, velocity: 0.74, timbre: 'musicbox' },
  { beat: 47, midi: 67, duration: 3.0, velocity: 0.76, timbre: 'musicbox' },
  ...chord(44, [48, 55, 60, 64], 5.5, 0.26, 'harp', 0.14),
];

// 2. Snowfall in the Pine Forest (Cozy Study Lo-Fi - Cmaj9 -> Am9 -> Fmaj9 -> G13)
const pineLofiEvents: SongEvent[] = [
  ...chord(0, [48, 55, 59, 62, 64], 7.5, 0.26, 'piano', 0.14),
  { beat: 1, midi: 76, duration: 1.5, velocity: 0.52, timbre: 'musicbox' },
  { beat: 2.5, midi: 74, duration: 1.0, velocity: 0.45, timbre: 'musicbox' },
  { beat: 3.5, midi: 72, duration: 2.0, velocity: 0.5, timbre: 'musicbox' },
  { beat: 6, midi: 71, duration: 1.5, velocity: 0.44, timbre: 'harp' },

  ...chord(8, [45, 52, 55, 59, 60], 7.5, 0.26, 'piano', 0.14),
  { beat: 9, midi: 72, duration: 1.5, velocity: 0.5, timbre: 'musicbox' },
  { beat: 10.5, midi: 76, duration: 1.5, velocity: 0.54, timbre: 'musicbox' },
  { beat: 12, midi: 79, duration: 2.2, velocity: 0.56, timbre: 'musicbox' },
  { beat: 14.5, midi: 76, duration: 1.5, velocity: 0.45, timbre: 'harp' },

  ...chord(16, [41, 48, 52, 55, 57], 7.5, 0.26, 'piano', 0.14),
  { beat: 17, midi: 74, duration: 1.8, velocity: 0.52, timbre: 'musicbox' },
  { beat: 19, midi: 72, duration: 1.2, velocity: 0.48, timbre: 'musicbox' },
  { beat: 20.5, midi: 69, duration: 2.0, velocity: 0.5, timbre: 'musicbox' },
  { beat: 22.5, midi: 72, duration: 1.5, velocity: 0.46, timbre: 'harp' },

  ...chord(24, [43, 50, 53, 57, 59], 7.5, 0.25, 'piano', 0.14),
  { beat: 25, midi: 71, duration: 1.5, velocity: 0.5, timbre: 'musicbox' },
  { beat: 26.5, midi: 74, duration: 1.5, velocity: 0.54, timbre: 'musicbox' },
  { beat: 28, midi: 76, duration: 2.0, velocity: 0.52, timbre: 'musicbox' },
  { beat: 30, midi: 74, duration: 1.8, velocity: 0.46, timbre: 'harp' },
];

// 3. Jingle Bells Celesta Waltz
const jingleEvents: SongEvent[] = [
  // E E E | E E E | E G C D | E - - -
  { beat: 0, midi: 76, duration: 0.9, velocity: 0.78, timbre: 'musicbox' },
  { beat: 1, midi: 76, duration: 0.9, velocity: 0.76, timbre: 'musicbox' },
  { beat: 2, midi: 76, duration: 1.8, velocity: 0.82, timbre: 'musicbox' },
  ...chord(0, [48, 55, 64], 3.8, 0.25, 'harp'),

  { beat: 4, midi: 76, duration: 0.9, velocity: 0.78, timbre: 'musicbox' },
  { beat: 5, midi: 76, duration: 0.9, velocity: 0.76, timbre: 'musicbox' },
  { beat: 6, midi: 76, duration: 1.8, velocity: 0.82, timbre: 'musicbox' },
  ...chord(4, [48, 55, 64], 3.8, 0.25, 'harp'),

  { beat: 8, midi: 76, duration: 0.9, velocity: 0.8, timbre: 'musicbox' },
  { beat: 9, midi: 79, duration: 0.9, velocity: 0.84, timbre: 'musicbox' },
  { beat: 10, midi: 72, duration: 1.4, velocity: 0.8, timbre: 'musicbox' },
  { beat: 11.5, midi: 74, duration: 0.5, velocity: 0.74, timbre: 'musicbox' },
  { beat: 12, midi: 76, duration: 3.5, velocity: 0.86, timbre: 'musicbox' },
  ...chord(8, [48, 55, 60, 64], 3.8, 0.26, 'piano'),
  ...chord(12, [48, 55, 64, 67], 3.8, 0.26, 'harp'),

  // F F F F | F E E E | E D D E | D - G -
  { beat: 16, midi: 77, duration: 0.9, velocity: 0.8, timbre: 'musicbox' },
  { beat: 17, midi: 77, duration: 0.9, velocity: 0.78, timbre: 'musicbox' },
  { beat: 18, midi: 77, duration: 1.4, velocity: 0.8, timbre: 'musicbox' },
  { beat: 19.5, midi: 77, duration: 0.5, velocity: 0.74, timbre: 'musicbox' },
  ...chord(16, [41, 48, 57, 60], 3.8, 0.26, 'piano'),

  { beat: 20, midi: 77, duration: 0.9, velocity: 0.8, timbre: 'musicbox' },
  { beat: 21, midi: 76, duration: 0.9, velocity: 0.78, timbre: 'musicbox' },
  { beat: 22, midi: 76, duration: 0.9, velocity: 0.75, timbre: 'musicbox' },
  { beat: 23, midi: 76, duration: 0.9, velocity: 0.75, timbre: 'musicbox' },
  ...chord(20, [48, 55, 60, 64], 3.8, 0.25, 'piano'),

  { beat: 24, midi: 76, duration: 0.9, velocity: 0.78, timbre: 'musicbox' },
  { beat: 25, midi: 74, duration: 0.9, velocity: 0.76, timbre: 'musicbox' },
  { beat: 26, midi: 74, duration: 0.9, velocity: 0.76, timbre: 'musicbox' },
  { beat: 27, midi: 76, duration: 0.9, velocity: 0.8, timbre: 'musicbox' },
  ...chord(24, [50, 57, 62, 66], 3.8, 0.25, 'piano'),

  { beat: 28, midi: 74, duration: 1.8, velocity: 0.82, timbre: 'musicbox' },
  { beat: 30, midi: 79, duration: 1.8, velocity: 0.86, timbre: 'musicbox' },
  ...chord(28, [43, 50, 55, 59], 3.8, 0.26, 'harp'),
];

// 4. Greensleeves Winter Nocturne (A minor)
const greensleevesEvents: SongEvent[] = [
  { beat: 0, midi: 69, duration: 1.0, velocity: 0.68, timbre: 'harp' },
  { beat: 1, midi: 72, duration: 2.0, velocity: 0.74, timbre: 'harp' },
  { beat: 3, midi: 74, duration: 1.0, velocity: 0.7, timbre: 'harp' },
  { beat: 4, midi: 76, duration: 1.5, velocity: 0.78, timbre: 'harp' },
  { beat: 5.5, midi: 77, duration: 0.5, velocity: 0.7, timbre: 'harp' },
  { beat: 6, midi: 76, duration: 1.0, velocity: 0.72, timbre: 'harp' },
  ...chord(1, [45, 52, 57, 60], 5.5, 0.24, 'piano', 0.12),

  { beat: 7, midi: 74, duration: 2.0, velocity: 0.72, timbre: 'harp' },
  { beat: 9, midi: 71, duration: 1.0, velocity: 0.68, timbre: 'harp' },
  { beat: 10, midi: 67, duration: 1.5, velocity: 0.72, timbre: 'harp' },
  { beat: 11.5, midi: 69, duration: 0.5, velocity: 0.68, timbre: 'harp' },
  { beat: 12, midi: 71, duration: 1.0, velocity: 0.7, timbre: 'harp' },
  ...chord(7, [43, 50, 55, 59], 5.5, 0.24, 'piano', 0.12),

  { beat: 13, midi: 72, duration: 2.0, velocity: 0.74, timbre: 'harp' },
  { beat: 15, midi: 69, duration: 1.0, velocity: 0.68, timbre: 'harp' },
  { beat: 16, midi: 69, duration: 1.5, velocity: 0.7, timbre: 'harp' },
  { beat: 17.5, midi: 68, duration: 0.5, velocity: 0.66, timbre: 'harp' },
  { beat: 18, midi: 69, duration: 1.0, velocity: 0.7, timbre: 'harp' },
  ...chord(13, [41, 48, 53, 57], 5.5, 0.24, 'piano', 0.12),

  { beat: 19, midi: 71, duration: 2.0, velocity: 0.74, timbre: 'harp' },
  { beat: 21, midi: 68, duration: 1.0, velocity: 0.68, timbre: 'harp' },
  { beat: 22, midi: 64, duration: 2.8, velocity: 0.7, timbre: 'harp' },
  ...chord(19, [40, 47, 52, 56], 5.5, 0.24, 'piano', 0.12),
];

// 5. Starlight Candlelight Lullaby (Pentatonic study calm)
const starlightEvents: SongEvent[] = [
  ...chord(0, [48, 55, 62], 4.0, 0.2, 'synth', 0.15),
  { beat: 0, midi: 72, duration: 2.0, velocity: 0.55, timbre: 'musicbox' },
  { beat: 2, midi: 76, duration: 2.0, velocity: 0.58, timbre: 'musicbox' },
  ...chord(4, [45, 52, 60], 4.0, 0.2, 'synth', 0.15),
  { beat: 4, midi: 79, duration: 2.0, velocity: 0.6, timbre: 'musicbox' },
  { beat: 6, midi: 76, duration: 2.0, velocity: 0.52, timbre: 'musicbox' },
  ...chord(8, [41, 48, 57], 4.0, 0.2, 'synth', 0.15),
  { beat: 8, midi: 74, duration: 2.0, velocity: 0.56, timbre: 'musicbox' },
  { beat: 10, midi: 72, duration: 2.0, velocity: 0.52, timbre: 'musicbox' },
  ...chord(12, [43, 50, 59], 4.0, 0.2, 'synth', 0.15),
  { beat: 12, midi: 69, duration: 1.5, velocity: 0.5, timbre: 'musicbox' },
  { beat: 13.5, midi: 72, duration: 2.5, velocity: 0.55, timbre: 'musicbox' },
];

export const BUILTIN_SONGS: BuiltinSongData[] = [
  {
    id: 'eve-birthday',
    title: '12·24 平安夜诞辰协奏曲',
    subtitle: 'Happy Birthday × Silent Night 八音盒编曲',
    bpm: 92,
    mood: '诞辰限定',
    durationLabel: '循环八音盒',
    totalBeats: 50,
    events: eveBirthdayEvents,
  },
  {
    id: 'pine-lofi',
    title: '雪落松林 · Winter Lo-Fi',
    subtitle: '温暖柔和冬夜钢琴与轻盈雪花音符',
    bpm: 74,
    mood: '科研专注',
    durationLabel: '无限轻音乐',
    totalBeats: 32,
    events: pineLofiEvents,
  },
  {
    id: 'jingle-waltz',
    title: '圣诞铃声圆舞曲',
    subtitle: 'Jingle Bells 晶莹钢片琴与竖琴伴奏',
    bpm: 118,
    mood: '节日欢愉',
    durationLabel: '循环演奏',
    totalBeats: 32,
    events: jingleEvents,
  },
  {
    id: 'greensleeves',
    title: '绿袖子冬夜变奏',
    subtitle: '古典冰雪竖琴与柔和冬日和声',
    bpm: 84,
    mood: '复古静谧',
    durationLabel: '循环演奏',
    totalBeats: 25,
    events: greensleevesEvents,
  },
  {
    id: 'starlight-lullaby',
    title: '星光烛火摇篮曲',
    subtitle: '极简五声八音盒 · 深夜阅读伴侣',
    bpm: 66,
    mood: '深夜治愈',
    durationLabel: '无限轻音乐',
    totalBeats: 16,
    events: starlightEvents,
  },
];
