export type RoomId = 'sanctuary' | 'music' | 'atelier' | 'musicbox' | 'celebration';

export type TaskCategory = 'paper' | 'experiment' | 'writing' | 'wish';

export interface ResearchTask {
  id: string;
  title: string;
  category: TaskCategory;
  done: boolean;
  createdAt: number;
  completedAt?: number;
}

export interface FocusSessionRecord {
  id: string;
  label: string;
  minutes: number;
  completedAt: number;
}

export interface TreeOrnament {
  id: string;
  kind: 'focus' | 'wish' | 'painting' | 'game';
  title: string;
  note?: string;
  color: string;
  x: number; // normalized 0..1 inside tree canvas
  y: number; // normalized 0..1 inside tree canvas
  imageDataUrl?: string;
  createdAt: number;
}

export interface BirthdayWish {
  id: string;
  text: string;
  year: number;
  createdAt: number;
}

export interface AmbientLevels {
  fireplace: number;
  wind: number;
  rain: number;
  cafe: number;
  clock: number;
  chimes: number;
}

export interface SavedMelody {
  id: string;
  name: string;
  bpm: number;
  scaleId: string;
  timbre: SynthTimbre;
  grid: boolean[][]; // [noteRow][stepCol]
}

export type SynthTimbre = 'musicbox' | 'piano' | 'harp' | 'synth';

export interface LocalTrack {
  id: string;
  name: string;
  url: string;
  duration?: number;
}

export interface BuiltinTrack {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  mood: string;
  durationLabel: string;
}

export interface AppPersistedState {
  birthdayName: string;
  tasks: ResearchTask[];
  notes: string;
  sessions: FocusSessionRecord[];
  ornaments: TreeOrnament[];
  wishes: BirthdayWish[];
  savedMelodies: SavedMelody[];
  highScore: number;
  ambient: AmbientLevels;
  snowIntensity: number;
}
