// Dynamic Kahoot-Style Procedural Arcade BGM Sequencer + Festive MP3 Tracks + Game-Show & RPG SFX
import type { GameSfxId, RoundType } from '../../../shared/types';

export type BgmTrackId = 'auto';

export type SynthPatternId =
  | 'lobby'
  | 'quiz'
  | 'obstacle'
  | 'territory'
  | 'video_rush'
  | 'bomb_pass'
  | 'greed_feast'
  | 'glass_bridge'
  | 'soulburn_finale'
  | 'split_steal'
  | 'victory';

export const BGM_TRACKS: { id: BgmTrackId; label: string; src?: string; synth?: SynthPatternId | 'auto' }[] = [
  { id: 'auto', label: 'AUTO ROUND BGM ⚡', synth: 'auto' },
];

// MIDI note number -> Hz
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface PatternSpec {
  bpm: number;
  steps: number; // 16th-note steps (32 = 2 bars)
  bass: (number | null)[];
  lead: (number | null)[];
  arp: (number | null)[];
  kick: number[];
  snare: number[];
  hat: number[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  chill?: boolean;
  drumScale?: number;
  leadGain?: number;
  arpGain?: number;
}

// 11 distinct, handcrafted procedural BGM patterns:
// Warm chill winter lo-fi for Home/Lobby + 1 tailored track for each of the 9 rounds + Victory fanfare
const PATTERNS: Record<SynthPatternId, PatternSpec> = {
  // Home & Lobby Sảnh Chờ: Warm, cozy Winter Lo-Fi / Snow-Globe Music-Box Chill (Fmaj7 -> Dm9 -> Bbmaj7 -> C9)
  lobby: {
    bpm: 84,
    steps: 32,
    chill: true,
    drumScale: 0.34,
    leadGain: 0.13,
    arpGain: 0.065,
    bass: [
      41, null, null, null, null, null, 45, null,
      38, null, null, null, null, null, 45, null,
      46, null, null, null, null, null, 41, null,
      48, null, null, null, null, null, 43, null,
    ],
    lead: [
      69, null, null, 72, null, null, 76, null,
      74, null, null, null, 72, null, 69, null,
      70, null, null, 74, null, null, 77, null,
      76, null, null, 72, null, null, null, null,
    ],
    arp: [
      77, null, 81, null, 84, null, 81, null,
      74, null, 77, null, 81, null, 77, null,
      74, null, 77, null, 82, null, 77, null,
      76, null, 79, null, 84, null, 79, null,
    ],
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    hat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    leadWave: 'sine',
    bassWave: 'sine',
  },

  // Vòng 1 (QUIZ): Energetic Kahoot-Style Driving Quiz Bounce (D minor / F major)
  quiz: {
    bpm: 130,
    steps: 32,
    bass: [
      50, null, 50, 62, null, 50, 57, null,
      53, null, 53, 65, null, 53, 60, null,
      48, null, 48, 60, null, 48, 55, null,
      46, null, 48, null, 50, null, 57, null,
    ],
    lead: [
      74, null, 77, null, 81, null, 77, null,
      74, 76, 77, null, 81, null, null, null,
      79, null, 76, null, 72, null, 76, null,
      77, null, 76, null, 74, null, 69, null,
    ],
    arp: [
      null, 86, null, 81, null, 86, null, 89,
      null, 89, null, 84, null, 89, null, 84,
      null, 84, null, 79, null, 84, null, 88,
      null, 82, null, 84, null, 86, null, 81,
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    hat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1],
    leadWave: 'square',
    bassWave: 'sawtooth',
  },

  // Vòng 2 (OBSTACLE): Smart, Inquisitive Olympia Crossword Thinking Groove (A minor / C major)
  obstacle: {
    bpm: 116,
    steps: 32,
    drumScale: 0.72,
    bass: [
      45, null, null, 45, null, 52, 48, null,
      48, null, null, 48, null, 55, 52, null,
      41, null, null, 41, null, 48, 45, null,
      43, null, 47, null, 50, null, 52, null,
    ],
    lead: [
      69, null, 72, null, 76, null, 72, 74,
      76, null, null, 79, 76, null, 72, null,
      69, null, 72, null, 74, null, 72, 69,
      71, null, 74, null, 76, null, null, null,
    ],
    arp: [
      81, null, 76, null, 81, null, 84, null,
      84, null, 79, null, 84, null, 88, null,
      77, null, 81, null, 84, null, 81, null,
      79, null, 83, null, 86, null, 83, null,
    ],
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0],
    leadWave: 'triangle',
    bassWave: 'triangle',
  },

  // Vòng 3 (TERRITORY): Hyper-Energetic Paint-Blitz Chiptune Dash (E major / C# minor)
  territory: {
    bpm: 144,
    steps: 32,
    bass: [
      40, null, 52, null, 40, 40, 52, null,
      44, null, 56, null, 44, 44, 56, null,
      45, null, 57, null, 47, null, 59, null,
      49, null, 47, null, 44, null, 47, null,
    ],
    lead: [
      76, 78, 80, null, 83, null, 80, null,
      76, null, 73, null, 76, 78, 80, null,
      81, null, 80, null, 78, null, 76, null,
      80, null, 83, null, 88, null, null, null,
    ],
    arp: [
      76, 80, 83, 80, 76, 80, 83, 88,
      73, 76, 80, 76, 73, 76, 80, 85,
      76, 81, 85, 81, 78, 83, 87, 83,
      80, 83, 88, 83, 80, 83, 88, 92,
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1],
    hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    leadWave: 'square',
    bassWave: 'triangle',
  },

  // Vòng 4 (VIDEO_RUSH): High-Speed Synthwave Turbo Acceleration (G minor)
  video_rush: {
    bpm: 150,
    steps: 32,
    bass: [
      43, 55, 43, 55, 43, 55, 43, 55,
      39, 51, 39, 51, 39, 51, 39, 51,
      46, 58, 46, 58, 46, 58, 46, 58,
      41, 53, 41, 53, 43, 55, 45, 57,
    ],
    lead: [
      79, null, 82, null, 86, null, 82, null,
      79, null, 77, null, 79, null, null, null,
      82, null, 86, null, 89, null, 86, null,
      84, null, 82, null, 79, null, 77, null,
    ],
    arp: [
      67, 70, 74, 79, 74, 70, 67, 70,
      63, 67, 70, 75, 70, 67, 63, 67,
      70, 74, 77, 82, 77, 74, 70, 74,
      65, 69, 72, 77, 72, 69, 65, 69,
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
  },

  // Vòng 5 (BOMB_PASS): Frantic Hot-Potato Ticking Chase (F# minor chromatic panic)
  bomb_pass: {
    bpm: 148,
    steps: 32,
    bass: [
      42, null, 42, 45, 42, null, 49, null,
      42, null, 42, 45, 48, null, 47, null,
      42, null, 42, 45, 42, null, 49, null,
      47, 46, 45, 44, 42, null, 49, null,
    ],
    lead: [
      78, null, 81, 78, 77, null, 78, null,
      85, null, 84, 83, 81, null, 78, null,
      78, null, 81, 78, 85, null, 81, null,
      83, null, 81, null, 78, null, 77, null,
    ],
    arp: [
      66, null, 73, null, 69, null, 73, null,
      66, null, 72, null, 71, null, 73, null,
      66, null, 73, null, 69, null, 73, null,
      71, 70, 69, 68, 66, null, 73, null,
    ],
    kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1],
    hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    leadWave: 'square',
    bassWave: 'sawtooth',
  },

  // Vòng 6 (GREED_FEAST): Sly, Sneaky Banquet Bluffing / Casino Heist Groove (C harmonic minor)
  greed_feast: {
    bpm: 112,
    steps: 32,
    drumScale: 0.78,
    bass: [
      36, null, null, 39, null, null, 43, null,
      44, null, null, 43, null, null, 39, null,
      41, null, null, 44, null, null, 43, null,
      38, null, 39, null, 43, null, 35, null,
    ],
    lead: [
      72, null, 75, null, 74, null, 72, 71,
      72, null, null, null, 67, null, null, null,
      77, null, 75, null, 74, null, 72, null,
      71, null, 74, null, 79, null, null, null,
    ],
    arp: [
      60, null, null, 63, null, null, 67, null,
      68, null, null, 67, null, null, 63, null,
      65, null, null, 68, null, null, 67, null,
      62, null, null, 67, null, 71, null, null,
    ],
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    hat: [1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
    leadWave: 'triangle',
    bassWave: 'triangle',
  },

  // Vòng 7 (GLASS_BRIDGE): Eerie Crystalline Ice-Bridge Survival Suspense (B minor)
  glass_bridge: {
    bpm: 104,
    steps: 32,
    drumScale: 0.62,
    bass: [
      35, null, null, null, 35, null, null, null,
      38, null, null, null, 35, null, null, null,
      31, null, null, null, 33, null, null, null,
      35, null, null, null, 34, null, null, null,
    ],
    lead: [
      83, null, null, 86, null, null, 85, null,
      83, null, null, null, 78, null, null, null,
      79, null, null, 83, null, null, 81, null,
      78, null, null, 82, null, null, null, null,
    ],
    arp: [
      71, null, 78, null, 74, null, 78, null,
      71, null, 78, null, 74, null, 78, null,
      67, null, 74, null, 69, null, 76, null,
      71, null, 78, null, 70, null, 78, null,
    ],
    kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1],
    leadWave: 'sine',
    bassWave: 'sine',
  },

  // Vòng 8 (SOULBURN_FINALE): Heroic Epic Seven RPG Boss / Finale Climax (E minor / Phrygian)
  soulburn_finale: {
    bpm: 144,
    steps: 32,
    bass: [
      40, 40, 52, 40, 40, 52, 43, 40,
      40, 40, 52, 40, 41, 41, 43, 40,
      45, 45, 57, 45, 45, 57, 48, 45,
      47, 47, 59, 47, 45, 43, 42, 47,
    ],
    lead: [
      76, null, 79, 76, 75, null, 76, null,
      83, null, 81, 79, 76, null, null, null,
      79, null, 81, 79, 76, null, 79, null,
      83, null, 84, 83, 79, null, 75, null,
    ],
    arp: [
      64, 67, 71, 67, 64, 67, 71, 67,
      64, 67, 71, 67, 65, 69, 72, 69,
      69, 72, 76, 72, 69, 72, 76, 72,
      71, 75, 79, 75, 71, 75, 79, 83,
    ],
    kick: [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1],
    hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
  },

  // Vòng 9 (SPLIT_STEAL): High-Stakes Psychological Showdown Heartbeat (C minor)
  split_steal: {
    bpm: 96,
    steps: 32,
    drumScale: 0.72,
    bass: [
      36, null, null, 36, null, null, 43, null,
      36, null, null, 36, null, null, 41, null,
      32, null, null, 32, null, null, 39, null,
      34, null, null, 34, 35, null, 38, null,
    ],
    lead: [
      72, null, null, null, 75, null, null, null,
      74, null, null, null, 72, null, 71, null,
      68, null, null, null, 72, null, null, null,
      74, null, 75, null, 79, null, null, null,
    ],
    arp: [
      60, null, 67, null, 63, null, 67, null,
      60, null, 67, null, 62, null, 67, null,
      56, null, 63, null, 60, null, 63, null,
      58, null, 65, null, 59, null, 67, null,
    ],
    kick: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],
    snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
    hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1],
    leadWave: 'triangle',
    bassWave: 'sine',
  },

  // FINISHED: Triumphant Podium / Victory Celebration Fanfare (G major)
  victory: {
    bpm: 132,
    steps: 32,
    bass: [
      43, null, 55, null, 43, null, 55, null,
      48, null, 60, null, 48, null, 60, null,
      45, null, 57, null, 50, null, 62, null,
      43, null, 55, null, 50, null, 55, null,
    ],
    lead: [
      79, null, 83, null, 86, null, 83, 86,
      88, null, 86, null, 84, null, null, null,
      81, null, 84, null, 86, null, 83, null,
      79, null, 83, null, 86, null, 91, null,
    ],
    arp: [
      79, 83, 86, 83, 79, 83, 86, 83,
      84, 88, 91, 88, 84, 88, 91, 88,
      81, 84, 88, 84, 86, 90, 93, 90,
      79, 83, 86, 91, 86, 83, 79, 86,
    ],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1],
    hat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
    leadWave: 'square',
    bassWave: 'triangle',
  },
};

class SoundFX {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private lastTimeUpAt = 0;

  public enabled = false;
  public bgmEnabled = false;
  public currentTrack: BgmTrackId = 'auto';
  public bgmVolume = 0.3;
  public sfxVolume = 0.92;

  // Dynamic game context for AUTO ARCADE BGM
  private activeRound: RoundType = 'LOBBY';
  private isUrgent = false;
  private isBossEnraged = false;

  // Procedural BGM scheduler state
  private schedulerTimer: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private noiseBuffer: AudioBuffer | null = null;

  private duckTimer: number | null = null;
  private duckRestoreTimer: number | null = null;
  private mp3FadeTimer: number | null = null;
  private isDucked = false;
  private externalDucked = false;

  private ensureAudioGraph(): boolean {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();

        // Master compressor so layered BGM + SFX impacts never clip
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
        comp.knee.setValueAtTime(16, this.ctx.currentTime);
        comp.ratio.setValueAtTime(6, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
        comp.release.setValueAtTime(0.16, this.ctx.currentTime);
        comp.connect(this.ctx.destination);

        // SFX bus
        const sfxGain = this.ctx.createGain();
        sfxGain.gain.setValueAtTime(this.sfxVolume, this.ctx.currentTime);
        sfxGain.connect(comp);
        this.masterGain = sfxGain;

        // Procedural BGM bus (with gentle warm lowpass filter)
        const bgmFilter = this.ctx.createBiquadFilter();
        bgmFilter.type = 'lowpass';
        bgmFilter.frequency.setValueAtTime(6800, this.ctx.currentTime);
        bgmFilter.connect(comp);

        const bGain = this.ctx.createGain();
        bGain.gain.setValueAtTime(this.bgmVolume, this.ctx.currentTime);
        bGain.connect(bgmFilter);
        this.bgmGain = bGain;

        // Pre-allocate short white noise buffer for drums
        const len = Math.floor(this.ctx.sampleRate * 0.25);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    } catch {
      return false;
    }
  }

  public setGameContext(round: RoundType, urgent = false, bossEnraged = false): void {
    if (this.activeRound !== round) {
      this.activeRound = round;
      this.currentStep = 0;
    }
    this.isUrgent = urgent;
    this.isBossEnraged = bossEnraged;
  }

  private resolveSynthPattern(): SynthPatternId | null {
    switch (this.activeRound) {
      case 'LOBBY':
        return 'lobby';
      case 'QUIZ':
        return 'quiz';
      case 'OBSTACLE':
        return 'obstacle';
      case 'TERRITORY':
        return 'territory';
      case 'VIDEO_RUSH':
        return 'video_rush';
      case 'BOMB_PASS':
        return 'bomb_pass';
      case 'GREED_FEAST':
        return 'greed_feast';
      case 'GLASS_BRIDGE':
        return 'glass_bridge';
      case 'SOULBURN_FINALE':
        return 'soulburn_finale';
      case 'SPLIT_STEAL':
        return 'split_steal';
      case 'FINISHED':
        return 'victory';
      default:
        return 'lobby';
    }
  }

  private startSynthLoop(): void {
    if (!this.ensureAudioGraph() || !this.ctx) return;
    if (this.schedulerTimer !== null) return;
    this.currentStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this.schedulerTimer = window.setInterval(() => this.scheduleSteps(), 25);
  }

  private stopSynthLoop(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleSteps(): void {
    if (!this.ctx || !this.bgmGain || !this.bgmEnabled) return;
    if (this.ctx.state !== 'running') return;
    const patId = this.resolveSynthPattern();
    if (!patId) return;

    const pat = PATTERNS[patId];
    const hurryBoost = !pat.chill && (this.isUrgent || (patId === 'soulburn_finale' && this.isBossEnraged)) ? 1.14 : 1.0;
    const stepDur = 60 / (pat.bpm * hurryBoost) / 4; // 16th note duration

    // Prevent catch-up note bursts after tab sleep or AudioContext resume
    if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }

    const lookahead = 0.11;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.playSynthStep(pat, patId, this.currentStep, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.currentStep = (this.currentStep + 1) % pat.steps;
    }
  }

  private playSynthStep(
    pat: PatternSpec,
    patId: SynthPatternId,
    step: number,
    time: number,
    stepDur: number
  ): void {
    if (!this.ctx || !this.bgmGain) return;
    const drumScale = pat.drumScale ?? 1;
    const isChill = Boolean(pat.chill);

    // 1. Punchy Arcade Kick (softened warm thump in chill mode)
    if (pat.kick[step]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isChill ? 96 : patId === 'soulburn_finale' ? 145 : 130, time);
      osc.frequency.exponentialRampToValueAtTime(isChill ? 42 : 36, time + (isChill ? 0.14 : 0.11));
      g.gain.setValueAtTime(0.46 * drumScale, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + (isChill ? 0.16 : 0.13));
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + 0.17);
    }

    // 2. Crisp Snare (gentle lo-fi brush in chill mode)
    if (pat.snare[step] && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(isChill ? 1200 : 1900, time);
      filt.Q.setValueAtTime(isChill ? 0.7 : 0.9, time);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24 * drumScale, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.bgmGain);
      src.start(time);
      src.stop(time + 0.11);

      if (!isChill) {
        // Snare body snap
        const body = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(210, time);
        body.frequency.exponentialRampToValueAtTime(100, time + 0.06);
        bg.gain.setValueAtTime(0.16 * drumScale, time);
        bg.gain.exponentialRampToValueAtTime(0.001, time + 0.065);
        body.connect(bg);
        bg.connect(this.bgmGain);
        body.start(time);
        body.stop(time + 0.07);
      }
    }

    // 3. Hi-Hat (double-time in urgent mode, ultra-soft shaker in chill mode)
    const hitHat = pat.hat[step] || (!isChill && this.isUrgent && step % 2 === 1);
    if (hitHat && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(isChill ? 5200 : 6800, time);
      const g = this.ctx.createGain();
      const vol = (this.isUrgent && !isChill ? 0.11 : 0.075) * drumScale;
      g.gain.setValueAtTime(vol, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.bgmGain);
      src.start(time);
      src.stop(time + 0.04);
    }

    // 4. Driving Bassline (warm sustained sub in chill mode)
    const bassMidi = pat.bass[step];
    if (bassMidi !== null) {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = pat.bassWave;
      osc.frequency.setValueAtTime(midiToFreq(bassMidi), time);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(isChill ? 420 : patId === 'soulburn_finale' ? 950 : 780, time);
      filt.frequency.exponentialRampToValueAtTime(isChill ? 220 : 260, time + stepDur * (isChill ? 3.2 : 1.4));
      const bassDur = stepDur * (isChill ? 3.6 : 1.55);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(isChill ? 0.22 : 0.26, time + (isChill ? 0.025 : 0.008));
      g.gain.exponentialRampToValueAtTime(0.001, time + bassDur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + bassDur + 0.04);
    }

    // 5. Catchy Lead Melody (dreamy warm Rhodes/music-box in chill mode)
    const leadMidi = pat.lead[step];
    if (leadMidi !== null) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = pat.leadWave;
      const freq = midiToFreq(leadMidi + (!isChill && this.isUrgent ? 2 : 0)); // +1 whole step key-change in hurry-up!
      osc.frequency.setValueAtTime(freq, time);
      const dur = stepDur * (isChill ? 3.4 : 1.85);
      const peak =
        pat.leadGain ??
        (pat.leadWave === 'square' ? 0.12 : pat.leadWave === 'sawtooth' ? 0.11 : 0.18);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(peak, time + (isChill ? 0.03 : 0.01));
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }

    // 6. Sparkly Arcade Chime / Arpeggio
    const arpMidi = pat.arp[step];
    if (arpMidi !== null) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(arpMidi + (!isChill && this.isUrgent ? 2 : 0)), time);
      const dur = stepDur * (isChill ? 2.4 : 1.25);
      const arpPeak = pat.arpGain ?? 0.085;
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(arpPeak, time + (isChill ? 0.015 : 0.006));
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (!this.isDucked && !this.externalDucked) {
      if (this.bgmAudio) this.bgmAudio.volume = this.bgmVolume;
      if (this.bgmGain && this.ctx) {
        this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.03);
      }
    }
  }

  private fadeMp3Volume(target: number, durationMs: number): void {
    if (this.mp3FadeTimer !== null) {
      window.clearInterval(this.mp3FadeTimer);
      this.mp3FadeTimer = null;
    }
    if (!this.bgmAudio) return;
    const clampedTarget = Math.max(0, Math.min(1, target));
    const startVol = this.bgmAudio.volume;
    const steps = Math.max(1, Math.round(durationMs / 25));
    let cur = 0;
    this.mp3FadeTimer = window.setInterval(() => {
      cur++;
      if (!this.bgmAudio || cur >= steps) {
        if (this.bgmAudio) this.bgmAudio.volume = clampedTarget;
        if (this.mp3FadeTimer !== null) {
          window.clearInterval(this.mp3FadeTimer);
          this.mp3FadeTimer = null;
        }
        return;
      }
      this.bgmAudio.volume = Math.max(0, Math.min(1, startVol + ((clampedTarget - startVol) * cur) / steps));
    }, 25);
  }

  public setExternalDuck(active: boolean): void {
    if (this.externalDucked === active) return;
    this.externalDucked = active;

    if (active) {
      if (this.duckRestoreTimer) {
        window.clearTimeout(this.duckRestoreTimer);
        this.duckRestoreTimer = null;
      }
      if (this.duckTimer) {
        window.clearInterval(this.duckTimer);
        this.duckTimer = null;
      }
      this.isDucked = false;
      if (this.bgmGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
        this.bgmGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
      }
      this.fadeMp3Volume(0, 350);
    } else {
      if (this.bgmGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.bgmGain.gain.cancelScheduledValues(now);
        this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
        this.bgmGain.gain.linearRampToValueAtTime(this.bgmVolume, now + 0.55);
      }
      this.fadeMp3Volume(this.bgmVolume, 550);
    }
  }

  public duckBgm(durationMs = 1400): void {
    if (!this.bgmEnabled || this.externalDucked) return;
    this.isDucked = true;
    if (this.duckRestoreTimer) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    if (this.duckTimer) {
      window.clearInterval(this.duckTimer);
      this.duckTimer = null;
    }
    const targetLow = Math.max(0.04, this.bgmVolume * 0.28);
    if (this.bgmAudio) this.bgmAudio.volume = targetLow;
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(targetLow, this.ctx.currentTime, 0.03);
    }

    this.duckRestoreTimer = window.setTimeout(() => {
      this.duckRestoreTimer = null;
      this.isDucked = false;
      if (this.externalDucked) return;
      if (this.bgmGain && this.ctx) {
        this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.18);
      }
      if (!this.bgmAudio) return;
      const startVol = this.bgmAudio.volume;
      const steps = 12;
      let cur = 0;
      this.duckTimer = window.setInterval(() => {
        cur++;
        if (this.externalDucked || !this.bgmAudio || cur >= steps) {
          if (!this.externalDucked && this.bgmAudio) this.bgmAudio.volume = this.bgmVolume;
          if (this.duckTimer) window.clearInterval(this.duckTimer);
          this.duckTimer = null;
          return;
        }
        this.bgmAudio.volume = startVol + ((this.bgmVolume - startVol) * cur) / steps;
      }, 45);
    }, durationMs);
  }

  public unlock(silent = false): boolean {
    if (!this.ensureAudioGraph()) return false;
    this.enabled = true;
    if (!silent) this.playTone(659.25, 0.08, 'triangle', 0.09, 0, 880);
    return true;
  }

  public setEnabled(enabled: boolean): void {
    if (enabled) this.unlock();
    else this.enabled = false;
  }

  private isMp3Track(trackId: BgmTrackId): boolean {
    return Boolean(BGM_TRACKS.find((t) => t.id === trackId)?.src);
  }

  private getTrackSrc(trackId: BgmTrackId): string {
    return BGM_TRACKS.find((t) => t.id === trackId)?.src ?? '/audio/xmas-jingle.mp3';
  }

  public setBgmTrack(trackId: BgmTrackId): void {
    this.currentTrack = trackId;
    if (!this.bgmEnabled) return;

    if (this.isMp3Track(trackId)) {
      this.stopSynthLoop();
      const src = this.getTrackSrc(trackId);
      if (!this.bgmAudio) {
        this.bgmAudio = new Audio(src);
        this.bgmAudio.loop = true;
      } else {
        this.bgmAudio.pause();
        this.bgmAudio.src = src;
        this.bgmAudio.load();
      }
      this.bgmAudio.volume = this.externalDucked ? 0 : this.bgmVolume;
      void this.bgmAudio.play().catch(() => {});
    } else {
      if (this.bgmAudio) this.bgmAudio.pause();
      this.startSynthLoop();
    }
  }

  public cycleBgmTrack(): BgmTrackId {
    const idx = BGM_TRACKS.findIndex((t) => t.id === this.currentTrack);
    const next = BGM_TRACKS[(idx + 1) % BGM_TRACKS.length].id;
    this.setBgmTrack(next);
    return next;
  }

  public setBgm(on: boolean): void {
    this.bgmEnabled = on;
    if (!on) {
      this.stopSynthLoop();
      if (this.bgmAudio) this.bgmAudio.pause();
      return;
    }

    if (this.isMp3Track(this.currentTrack)) {
      this.stopSynthLoop();
      try {
        if (!this.bgmAudio) {
          this.bgmAudio = new Audio(this.getTrackSrc(this.currentTrack));
          this.bgmAudio.loop = true;
        }
        this.bgmAudio.volume = this.externalDucked ? 0 : this.bgmVolume;
        void this.bgmAudio.play().catch(() => {});
      } catch {
        // ignore autoplay refusal
      }
    } else {
      if (this.bgmAudio) this.bgmAudio.pause();
      this.startSynthLoop();
    }
  }

  // --- Low-level synthesis primitives ---

  private playTone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gain = 0.12,
    delay = 0,
    endFreq?: number,
    attack = 0.01
  ): void {
    if (!this.enabled) return;
    if (!this.ensureAudioGraph() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private playBellNote(freq: number, dur: number, gain = 0.13, delay = 0): void {
    this.playTone(freq, dur, 'sine', gain, delay, undefined, 0.006);
    this.playTone(freq * 2, dur * 0.65, 'triangle', gain * 0.32, delay, undefined, 0.005);
    this.playTone(freq * 3, dur * 0.35, 'sine', gain * 0.14, delay, undefined, 0.004);
  }

  private playNoise(
    dur: number,
    gain = 0.14,
    delay = 0,
    filterType: BiquadFilterType = 'bandpass',
    freqHz = 1400,
    endFreqHz?: number,
    q = 1.2
  ): void {
    if (!this.enabled) return;
    if (!this.ensureAudioGraph() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.exp((-i / sampleCount) * 3.8);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(freqHz, now);
    if (endFreqHz !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreqHz), now + dur);
    }

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.03);
  }

  // --- Curated Game-Show & Anime-RPG SFX ---

  public tick(urgent = false): void {
    if (urgent) {
      this.playTone(1046.5, 0.075, 'triangle', 0.15, 0, 1174.66, 0.004);
      this.playTone(1567.98, 0.07, 'sine', 0.09, 0.04, undefined, 0.004);
    } else {
      this.playTone(740, 0.055, 'triangle', 0.09, 0, 620, 0.004);
    }
  }

  public timeUp(): void {
    const now = Date.now();
    if (now - this.lastTimeUpAt < 650) return;
    this.lastTimeUpAt = now;
    this.playTone(466.16, 0.15, 'triangle', 0.16, 0, 440, 0.008);
    this.playTone(233.08, 0.16, 'sawtooth', 0.08, 0, 220, 0.01);
    this.playTone(349.23, 0.36, 'triangle', 0.17, 0.17, 261.63, 0.01);
    this.playTone(174.61, 0.38, 'sawtooth', 0.09, 0.17, 130.81, 0.01);
  }

  public pop(): void {
    this.playTone(540, 0.06, 'triangle', 0.13, 0, 960, 0.003);
    this.playTone(1080, 0.045, 'sine', 0.08, 0.01, 1480, 0.003);
    this.playNoise(0.025, 0.05, 0, 'highpass', 3600);
  }

  public rankUp(): void {
    this.playBellNote(587.33, 0.08, 0.12, 0);
    this.playBellNote(783.99, 0.09, 0.13, 0.05);
    this.playBellNote(1046.5, 0.16, 0.14, 0.1);
  }

  public rankDown(): void {
    this.playTone(392, 0.08, 'triangle', 0.08, 0, 311.13, 0.006);
  }

  public correct(): void {
    this.playTone(261.63, 0.12, 'triangle', 0.12, 0, 523.25, 0.004);
    this.playBellNote(659.25, 0.16, 0.16, 0);
    this.playBellNote(880, 0.18, 0.16, 0.06);
    this.playBellNote(1046.5, 0.3, 0.18, 0.12);
    this.playNoise(0.08, 0.05, 0.12, 'highpass', 5200);
  }

  public buzzer(): void {
    this.playNoise(0.05, 0.09, 0, 'highpass', 2800);
    this.playTone(440, 0.12, 'square', 0.09, 0, 880, 0.004);
    this.playBellNote(880, 0.15, 0.18, 0);
    this.playBellNote(1318.51, 0.36, 0.2, 0.055);
  }

  public roundStart(): void {
    this.playTone(130.81, 0.22, 'sine', 0.2, 0, 65, 0.004);
    this.playTone(440, 0.1, 'triangle', 0.15, 0);
    this.playTone(554.37, 0.1, 'triangle', 0.15, 0.08);
    this.playTone(659.25, 0.12, 'triangle', 0.16, 0.16);
    this.playBellNote(880, 0.35, 0.19, 0.24);
    this.playNoise(0.14, 0.08, 0.24, 'highpass', 4200);
  }

  /** Rich multi-phase signature cutscene stinger per round (synced to 5.9s INTRO -> TITLE -> EXIT) */
  public cutsceneForRound(round: RoundType): void {
    if (round === 'FINISHED') {
      this.ceremonyFanfare();
      return;
    }
    this.duckBgm(5800);

    // Phase 1 (0.0s - 1.2s): Heavy shutter slam + metallic lock + rising tension sweep
    this.playTone(145, 0.34, 'sine', 0.34, 0, 34, 0.003);
    this.playNoise(0.24, 0.2, 0, 'bandpass', 2200, 380, 1.1);
    this.playTone(180, 0.95, 'sawtooth', 0.08, 0.24, 720, 0.04);
    this.playTone(270, 0.95, 'triangle', 0.09, 0.28, 1080, 0.04);
    this.playNoise(0.85, 0.11, 0.3, 'bandpass', 500, 4200, 1.6);

    // Phase 2 (1.25s): Massive Title Slam Drop
    this.playTone(135, 0.55, 'sine', 0.36, 1.25, 32, 0.003);
    this.playNoise(0.32, 0.22, 1.25, 'lowpass', 2200, 180, 0.85);

    if (round === 'QUIZ') {
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      fanfare.forEach((n, i) => this.playBellNote(n, 0.36, 0.17, 1.32 + i * 0.09));
      this.playTone(261.63, 0.7, 'triangle', 0.14, 1.75);
      this.playTone(392.0, 0.7, 'triangle', 0.12, 1.75);
    } else if (round === 'OBSTACLE') {
      // Crisp Olympia tile-flip chimes + resonant gong + sparkle arpeggio
      [523.25, 659.25, 783.99, 1046.5, 1174.66, 1567.98].forEach((f, i) =>
        this.playBellNote(f, 0.32, 0.16, 1.3 + i * 0.11)
      );
      this.playTone(146.83, 0.8, 'sine', 0.3, 1.95, 48, 0.005);
      this.playNoise(0.35, 0.12, 1.95, 'highpass', 4400);
    } else if (round === 'TERRITORY') {
      // Epic war horns + marching war drums
      this.playTone(196, 0.65, 'sawtooth', 0.16, 1.28, 293.66, 0.02);
      this.playTone(293.66, 0.7, 'sawtooth', 0.14, 1.65, 392, 0.02);
      this.playTone(392, 0.85, 'sawtooth', 0.14, 2.1, 587.33, 0.02);
      [1.3, 1.52, 1.74, 1.96, 2.18, 2.32].forEach((t) =>
        this.playTone(115, 0.15, 'sine', 0.32, t, 36, 0.003)
      );
      this.playBellNote(783.99, 0.55, 0.18, 2.35);
    } else if (round === 'VIDEO_RUSH') {
      // Turbo synthwave engine rev + high-speed warp arpeggio
      this.playTone(110, 0.72, 'sawtooth', 0.16, 1.28, 980, 0.02);
      this.playNoise(0.55, 0.16, 1.32, 'bandpass', 600, 5600, 1.8);
      [783.99, 987.77, 1174.66, 1318.51, 1567.98].forEach((f, i) =>
        this.playBellNote(f, 0.34, 0.17, 1.85 + i * 0.09)
      );
    } else if (round === 'BOMB_PASS') {
      // Industrial klaxon alarms + rapid fuse sizzle + deep shock
      [1.3, 1.68, 2.06].forEach((t) => {
        this.playTone(640, 0.22, 'sawtooth', 0.17, t, 420, 0.005);
        this.playTone(320, 0.22, 'square', 0.11, t, 210, 0.005);
      });
      this.playNoise(0.9, 0.15, 2.35, 'highpass', 3800);
      this.playTone(130, 0.55, 'sine', 0.36, 2.45, 32, 0.004);
    } else if (round === 'GREED_FEAST') {
      // Casino heist jazz-bell flourish + coin cascade
      [392, 466.16, 587.33, 698.46, 783.99, 932.33, 1174.66].forEach((f, i) =>
        this.playBellNote(f, 0.3, 0.15, 1.3 + i * 0.1)
      );
      this.playNoise(0.28, 0.12, 2.05, 'highpass', 5400);
    } else if (round === 'GLASS_BRIDGE') {
      // Eerie crystalline ice chimes + deep glacier crack
      [1567.98, 1396.91, 1174.66, 1046.5, 880].forEach((f, i) =>
        this.playBellNote(f, 0.42, 0.15, 1.3 + i * 0.15)
      );
      this.playTone(95, 0.65, 'sine', 0.3, 2.15, 30, 0.004);
      this.playNoise(0.32, 0.2, 2.15, 'highpass', 3200);
    } else if (round === 'SOULBURN_FINALE') {
      // Epic Seven Soulburn S3 overdrive surge + heroic brass/bell chord
      this.playTone(196, 0.42, 'sawtooth', 0.14, 1.28, 1174.66, 0.02);
      this.playTone(392, 0.42, 'triangle', 0.14, 1.32, 1567.98, 0.02);
      this.playTone(150, 0.6, 'sine', 0.36, 1.7, 30, 0.004);
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) =>
        this.playBellNote(f, 0.44, 0.17, 1.75 + i * 0.085)
      );
    } else if (round === 'SPLIT_STEAL') {
      // Intense double heartbeat + metallic vault lock + ominous minor chord
      [1.3, 1.95, 2.55].forEach((t) => {
        this.playTone(68, 0.13, 'sine', 0.32, t, 36, 0.006);
        this.playTone(56, 0.16, 'sine', 0.24, t + 0.17, 30, 0.006);
      });
      this.playTone(110, 0.75, 'sawtooth', 0.13, 2.75, 82.41, 0.02);
      this.playBellNote(523.25, 0.55, 0.17, 2.8);
      this.playBellNote(622.25, 0.55, 0.15, 2.95);
    } else {
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) =>
        this.playBellNote(f, 0.4, 0.16, 1.3 + i * 0.09)
      );
    }

    // Phase 3 (4.9s): Shutter Open Whoosh + Crisp Arcade GO! Chord into Rules Modal
    this.playNoise(0.32, 0.18, 4.88, 'bandpass', 1200, 4800, 1.4);
    this.playTone(150, 0.38, 'sine', 0.3, 4.92, 42, 0.004);
    this.playBellNote(1046.5, 0.38, 0.17, 4.94);
    this.playBellNote(1318.51, 0.44, 0.18, 5.02);
    this.playBellNote(1567.98, 0.52, 0.18, 5.1);
  }

  /** Grand Gala Ceremony Cutscene Fanfare: timpani roll + sleigh shimmer + royal brass chord + fireworks */
  public ceremonyFanfare(): void {
    this.duckBgm(3400);
    // Timpani roll buildup (0.0s -> 0.85s)
    for (let i = 0; i < 12; i++) {
      const t = i * 0.068;
      this.playTone(92 + i * 2.5, 0.09, 'sine', 0.12 + i * 0.014, t, 54, 0.004);
      this.playNoise(0.055, 0.04 + i * 0.008, t, 'bandpass', 700 + i * 160, 1200, 1.4);
    }
    // Majestic royal fanfare melody (C5 - E5 - G5 - C6 - G5 - C6 - E6)
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
    const times = [0.85, 0.99, 1.13, 1.29, 1.52, 1.66, 1.88];
    const durs = [0.16, 0.16, 0.16, 0.28, 0.14, 0.24, 0.95];
    notes.forEach((n, i) => {
      this.playBellNote(n, durs[i], 0.17, times[i]);
      this.playTone(n * 0.5, durs[i], 'triangle', 0.11, times[i]);
    });
    // Warm Christmas sleigh shimmer & firework sparkle
    [1.3, 1.68, 1.9, 2.15].forEach((t) => {
      this.playNoise(0.18, 0.075, t, 'highpass', 5400);
    });
  }

  /** Crisp pixel firework launch + sparkling burst */
  public fireworkPop(): void {
    this.playTone(320, 0.14, 'sine', 0.07, 0, 1180, 0.005);
    this.playTone(125, 0.26, 'sine', 0.2, 0.14, 34, 0.003);
    this.playNoise(0.28, 0.16, 0.14, 'bandpass', 2400, 750, 0.9);
    this.playNoise(0.22, 0.09, 0.18, 'highpass', 4800);
    this.playBellNote(1567.98, 0.22, 0.09, 0.17);
    this.playBellNote(2093, 0.26, 0.08, 0.22);
  }

  /** Round 5: Industrial Klaxon + Shock for Surprise Bomb Events */
  public bombEvent(): void {
    this.duckBgm(1600);
    [0, 0.24, 0.48].forEach((t) => {
      this.playTone(620, 0.16, 'sawtooth', 0.14, t, 420, 0.006);
      this.playTone(310, 0.16, 'square', 0.09, t, 210, 0.006);
    });
    this.playTone(130, 0.38, 'sine', 0.3, 0.68, 36, 0.004);
    this.playNoise(0.28, 0.18, 0.68, 'bandpass', 2200, 500, 1.2);
  }

  /** Round 5: Kinetic Bomb Toss Whoosh + Spark Pop */
  public bombPass(): void {
    this.playNoise(0.14, 0.16, 0, 'bandpass', 900, 3600, 1.5);
    this.playTone(380, 0.12, 'triangle', 0.16, 0, 920, 0.004);
    this.playBellNote(1046.5, 0.14, 0.13, 0.07);
  }

  /** Round 6: Banquet Safe Coin Payout */
  public feastSafe(): void {
    this.duckBgm(1300);
    [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => this.playBellNote(f, 0.24, 0.15, i * 0.07));
    this.playNoise(0.22, 0.09, 0.25, 'highpass', 5600);
  }

  /** Round 6: Banquet Explode Chaos */
  public feastBoom(): void {
    this.duckBgm(1700);
    this.boom();
    this.playTone(220, 0.35, 'sawtooth', 0.13, 0.18, 82, 0.008);
    this.playNoise(0.32, 0.16, 0.15, 'highpass', 2800);
  }

  /** Round 8 (Soulburn Finale): Distinct Heroic Correct Result */
  public r8Correct(): void {
    this.duckBgm(1400);
    this.playTone(130.81, 0.32, 'sine', 0.26, 0, 65.41, 0.004);
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      this.playBellNote(f, 0.34, 0.17, i * 0.055);
    });
    this.playNoise(0.22, 0.08, 0.22, 'highpass', 5400);
  }

  /** Round 8 (Soulburn Finale): Distinct Heavy Wrong Result */
  public r8Wrong(): void {
    this.duckBgm(1200);
    this.playTone(175, 0.34, 'sawtooth', 0.18, 0, 82, 0.005);
    this.playTone(185, 0.34, 'square', 0.1, 0.02, 87, 0.005);
    this.playTone(95, 0.42, 'sine', 0.26, 0.14, 38, 0.005);
    this.playNoise(0.24, 0.16, 0.04, 'lowpass', 1400, 260, 1.1);
  }

  /** Round 8: Massive Soulburn x2 Hit Fanfare */
  public r8SoulburnHit(): void {
    this.duckBgm(2200);
    this.playTone(220, 0.18, 'sawtooth', 0.16, 0, 1320, 0.008);
    this.playTone(155, 0.55, 'sine', 0.38, 0.14, 30, 0.004);
    this.playNoise(0.36, 0.24, 0.14, 'lowpass', 2600, 220, 0.85);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093];
    notes.forEach((f, i) => this.playBellNote(f, 0.42, 0.16, 0.18 + i * 0.055));
  }

  /** Round 8: Soulburn Overload Failure */
  public r8SoulburnFail(): void {
    this.duckBgm(1700);
    this.playTone(440, 0.45, 'sawtooth', 0.16, 0, 62, 0.006);
    this.playTone(293.66, 0.5, 'square', 0.1, 0.06, 55, 0.006);
    this.playTone(120, 0.55, 'sine', 0.34, 0.1, 28, 0.004);
    this.playNoise(0.45, 0.22, 0.08, 'bandpass', 2400, 300, 1.0);
  }

  /** Round 8: Steal Success Electric Snatch */
  public r8StealOk(): void {
    this.duckBgm(1600);
    this.playNoise(0.14, 0.18, 0, 'bandpass', 2400, 6400, 1.8);
    [659.25, 880, 1174.66, 1567.98].forEach((f, i) => this.playBellNote(f, 0.28, 0.17, i * 0.06));
    this.playTone(164.81, 0.35, 'sine', 0.26, 0.12, 55, 0.004);
  }

  /** Round 8: Steal Fail */
  public r8StealFail(): void {
    this.duckBgm(1200);
    this.rimshot();
    this.playTone(196, 0.28, 'sawtooth', 0.14, 0.16, 98, 0.006);
  }

  /** Round 8: Spotlight Answer Reveal */
  public r8Reveal(): void {
    this.duckBgm(1000);
    this.playNoise(0.18, 0.1, 0, 'highpass', 4200);
    [587.33, 880, 1174.66, 1760].forEach((f, i) => this.playBellNote(f, 0.32, 0.14, i * 0.05));
  }

  /** Dramatic retro arcade shutter-slam + power-up fanfare for Lobby -> Round 1 cutscene */
  public cutsceneStart(): void {
    this.duckBgm(2600);
    // 1. Shutter slam impact
    this.playTone(150, 0.28, 'sine', 0.26, 0, 38, 0.004);
    this.playNoise(0.22, 0.16, 0, 'bandpass', 1800, 420, 1.3);
    // 2. Rising arcade synth charge
    this.playTone(220, 0.42, 'sawtooth', 0.08, 0.25, 880, 0.02);
    this.playTone(330, 0.42, 'triangle', 0.09, 0.28, 1318.5, 0.02);
    // 3. Stage 01 title slam chord
    this.playTone(130.81, 0.45, 'sine', 0.28, 0.78, 44, 0.004);
    this.playNoise(0.25, 0.16, 0.78, 'lowpass', 1600, 240, 0.9);
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((n, i) => this.playBellNote(n, 0.28, 0.15, 0.82 + i * 0.075));
    // 4. Shutter open whoosh + GO ping
    this.playNoise(0.22, 0.12, 2.2, 'highpass', 2400);
    this.playBellNote(1318.51, 0.35, 0.16, 2.28);
  }

  public dualAttack(): void {
    this.duckBgm(1000);
    this.playNoise(0.11, 0.14, 0, 'bandpass', 1800, 4600, 1.8);
    this.playNoise(0.08, 0.1, 0.06, 'bandpass', 2600, 5800, 2.0);
    this.playBellNote(523.25, 0.14, 0.13, 0.03);
    this.playBellNote(659.25, 0.14, 0.13, 0.095);
    this.playBellNote(783.99, 0.15, 0.14, 0.16);
    this.playBellNote(1046.5, 0.38, 0.17, 0.225);
  }

  public victory(): void {
    this.duckBgm(1600);
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.08, 0.16, 0.24, 0.36, 0.44];
    const durs = [0.13, 0.13, 0.13, 0.18, 0.12, 0.5];
    notes.forEach((n, i) => this.playBellNote(n, durs[i], 0.15, delays[i]));
    this.playTone(523.25, 0.5, 'triangle', 0.1, 0.44);
    this.playTone(659.25, 0.5, 'triangle', 0.09, 0.44);
    this.playNoise(0.24, 0.06, 0.46, 'highpass', 5800);
  }

  public summon(): void {
    this.duckBgm(2000);
    const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98, 2093];
    notes.forEach((n, i) => {
      this.playBellNote(n, 0.42, 0.11 + i * 0.008, i * 0.085);
    });
    this.playTone(196, 0.7, 'sine', 0.12, 0.55, 783.99, 0.05);
    this.playNoise(0.45, 0.08, 0.58, 'highpass', 5200);
  }

  public soulburn(): void {
    this.duckBgm(1300);
    this.playTone(196, 0.28, 'sawtooth', 0.1, 0, 987.77, 0.02);
    this.playTone(392, 0.28, 'triangle', 0.11, 0.03, 1318.51, 0.02);
    this.playNoise(0.24, 0.12, 0.02, 'bandpass', 700, 3600, 2.0);
    this.playTone(150, 0.42, 'sine', 0.24, 0.26, 36, 0.005);
    this.playTone(110, 0.34, 'sawtooth', 0.12, 0.26, 44, 0.005);
    this.playNoise(0.28, 0.18, 0.26, 'lowpass', 1400, 260, 0.9);
  }

  public boom(): void {
    this.duckBgm(1600);
    // Initial detonation crack
    this.playNoise(0.09, 0.32, 0, 'highpass', 1800, 600, 0.9);
    // Heavy sub-bass punch
    this.playTone(165, 0.65, 'sine', 0.36, 0, 26, 0.003);
    this.playTone(110, 0.58, 'sawtooth', 0.22, 0.01, 24, 0.005);
    this.playTone(72, 0.72, 'triangle', 0.24, 0.02, 22, 0.008);
    // Explosion body rumble + debris crackle
    this.playNoise(0.75, 0.3, 0.02, 'lowpass', 1400, 120, 0.7);
    this.playNoise(0.28, 0.18, 0.06, 'bandpass', 2400, 420, 1.2);
    this.playNoise(0.22, 0.12, 0.22, 'bandpass', 1600, 320, 1.4);
  }

  public failER(): void {
    this.playNoise(0.09, 0.11, 0, 'highpass', 3800);
    this.playBellNote(2349, 0.08, 0.07, 0);
    this.playTone(185, 0.15, 'sawtooth', 0.11, 0.04, 168, 0.006);
    this.playTone(196, 0.15, 'square', 0.06, 0.04, 178, 0.006);
    this.playTone(146.83, 0.26, 'sawtooth', 0.12, 0.18, 118, 0.006);
    this.playTone(155.56, 0.26, 'square', 0.065, 0.18, 124, 0.006);
  }

  public airhorn(): void {
    this.duckBgm(1100);
    [0, 0.16, 0.34].forEach((delay, idx) => {
      const dur = idx === 2 ? 0.38 : 0.12;
      this.playTone(392, dur, 'sawtooth', 0.12, delay, 415, 0.006);
      this.playTone(493.88, dur, 'sawtooth', 0.09, delay, 523, 0.006);
      this.playTone(783.99, dur, 'square', 0.04, delay, 800, 0.006);
    });
  }

  public drumroll(): void {
    this.duckBgm(1800);
    const hits = 18;
    for (let i = 0; i < hits; i++) {
      const t = (i / hits) * 1.25;
      const gain = 0.04 + (i / hits) * 0.11;
      this.playNoise(0.055, gain, t, 'bandpass', 1600 + i * 50, undefined, 1.4);
    }
    this.playNoise(0.45, 0.14, 1.28, 'highpass', 3200);
    this.playTone(130.81, 0.38, 'sine', 0.16, 1.28, 65, 0.01);
  }

  public applause(): void {
    this.duckBgm(1600);
    for (let i = 0; i < 16; i++) {
      this.playNoise(0.09, 0.06 + Math.random() * 0.05, i * 0.085, 'bandpass', 900 + Math.random() * 1100, undefined, 1.1);
    }
    this.sleigh();
  }

  public gasp(): void {
    this.playTone(440, 0.32, 'triangle', 0.12, 0, 185, 0.02);
    this.playTone(466, 0.32, 'sawtooth', 0.06, 0, 196, 0.02);
    this.playNoise(0.28, 0.11, 0, 'bandpass', 2400, 700, 1.8);
  }

  public rimshot(): void {
    this.playTone(190, 0.11, 'triangle', 0.18, 0, 95, 0.004);
    this.playTone(135, 0.14, 'triangle', 0.18, 0.14, 68, 0.004);
    this.playNoise(0.06, 0.14, 0.14, 'bandpass', 1800, undefined, 1.5);
    this.playNoise(0.42, 0.14, 0.28, 'highpass', 4200);
  }

  public sleigh(): void {
    [0, 0.09, 0.18, 0.31, 0.4].forEach((d, i) => {
      const f = i % 2 === 0 ? 3135 : 3520;
      this.playNoise(0.11, 0.07, d, 'highpass', 5800);
      this.playTone(f, 0.14, 'sine', 0.045, d, undefined, 0.002);
    });
  }

  public snowball(): void {
    this.playNoise(0.12, 0.08, 0, 'bandpass', 1200, 2800, 1.8);
    this.playNoise(0.09, 0.09, 0.18, 'lowpass', 900, 280, 1.0);
  }

  public heartbeat(): void {
    this.playTone(68, 0.11, 'sine', 0.24, 0, 38, 0.008);
    this.playTone(58, 0.14, 'sine', 0.18, 0.16, 34, 0.008);
  }

  public shatter(): void {
    this.playNoise(0.32, 0.2, 0, 'highpass', 2400);
    [2489, 1975, 2960, 1661, 2217].forEach((freq, i) => {
      this.playTone(freq, 0.09, 'sine', 0.08, i * 0.028, freq * 0.72, 0.002);
    });
    this.playTone(280, 0.36, 'sine', 0.13, 0.11, 68, 0.008);
    this.playNoise(0.22, 0.1, 0.22, 'bandpass', 900, 320, 1.2);
  }

  public lock(): void {
    this.playNoise(0.035, 0.1, 0, 'bandpass', 2800, 1200, 2.0);
    this.playTone(293.66, 0.08, 'triangle', 0.13, 0);
    this.playTone(440, 0.22, 'triangle', 0.15, 0.065);
    this.playTone(220, 0.24, 'sine', 0.12, 0.065);
  }

  /** Split/Steal Finale: BOTH SPLIT — Grand Golden Fireworks & Triumphant Chord */
  public splitStealBothSplit(): void {
    this.duckBgm(2600);
    // Firework launch whistles + sparkle pops
    this.playTone(320, 0.24, 'sine', 0.12, 0, 1480, 0.01);
    this.playNoise(0.28, 0.16, 0.22, 'highpass', 3800);
    this.playTone(130.81, 0.55, 'sine', 0.34, 0.2, 48, 0.004);
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093];
    fanfare.forEach((f, i) => this.playBellNote(f, 0.52, 0.18, 0.22 + i * 0.065));
    // Secondary firework bursts
    this.playNoise(0.24, 0.14, 0.62, 'bandpass', 2800, 6200, 1.4);
    this.playNoise(0.26, 0.14, 0.92, 'highpass', 4600);
    this.playBellNote(1046.5, 0.7, 0.16, 0.92);
    this.playBellNote(1567.98, 0.7, 0.16, 0.92);
  }

  /** Split/Steal Finale: ONE STEAL (BETRAYAL!) — Blazing Fire Ignition + Lightning Slash + Massive Impact */
  public splitStealOneSteal(): void {
    this.duckBgm(2800);
    // Razor betrayal blade slash + metallic ring
    this.playNoise(0.14, 0.3, 0, 'bandpass', 3600, 900, 1.8);
    this.playTone(1760, 0.18, 'sawtooth', 0.14, 0, 220, 0.003);
    // Blazing fire detonation + sub-bass slam
    this.playTone(185, 0.85, 'sine', 0.44, 0.08, 24, 0.003);
    this.playTone(110, 0.72, 'sawtooth', 0.26, 0.08, 28, 0.004);
    this.playNoise(0.95, 0.32, 0.09, 'lowpass', 2200, 180, 0.75);
    // Fiery crackling roar & dramatic minor brass stab
    this.playNoise(0.55, 0.2, 0.26, 'bandpass', 1800, 600, 1.1);
    [233.08, 277.18, 349.23].forEach((f) => {
      this.playTone(f, 0.75, 'sawtooth', 0.11, 0.28, f * 0.98, 0.015);
    });
    this.playBellNote(932.33, 0.55, 0.15, 0.34);
  }

  /** Split/Steal Finale: BOTH STEAL — Nuclear Implosion + Shattered Vault + Alarm */
  public splitStealBothSteal(): void {
    this.duckBgm(2800);
    this.boom();
    this.shatter();
    // Double shockwave + chaos klaxon
    this.playTone(140, 0.85, 'sawtooth', 0.26, 0.24, 22, 0.004);
    this.playNoise(0.75, 0.28, 0.24, 'lowpass', 1800, 110, 0.8);
    [0.45, 0.72].forEach((t) => {
      this.playTone(587.33, 0.18, 'sawtooth', 0.14, t, 415.3, 0.005);
      this.playTone(293.66, 0.18, 'square', 0.1, t, 207.65, 0.005);
    });
  }

  public stealChaos(): void {
    this.boom();
  }

  // --- R6 World Boss Raid Differentiated Damage SFX ---

  /** Punchy RPG sword cleave + sub-thump + metallic snap with slight pitch variance for NORMAL hits */
  public bossHitNormal(): void {
    const v = 0.92 + Math.random() * 0.16;
    // Heavy sub-bass punch
    this.playTone(195 * v, 0.11, 'sine', 0.34, 0, 46, 0.003);
    // Gritty blade crunch
    this.playTone(340 * v, 0.09, 'sawtooth', 0.16, 0, 92, 0.003);
    // Crisp high-frequency steel slash
    this.playNoise(0.085, 0.24, 0, 'bandpass', 3200 * v, 1100, 1.4);
    // Short metallic hit-confirm ping
    this.playTone(1180 * v, 0.055, 'triangle', 0.11, 0.01, 760 * v, 0.002);
  }

  /** Double synchronized heavy cleave + power chord + metallic crit ring for DUAL ATTACK */
  public bossHitDual(): void {
    this.duckBgm(750);
    // Hit 1: punchy cleave
    this.playTone(210, 0.12, 'sine', 0.34, 0, 52, 0.003);
    this.playNoise(0.09, 0.24, 0, 'bandpass', 2600, 5400, 1.6);
    this.playTone(420, 0.11, 'sawtooth', 0.16, 0, 160, 0.003);
    // Hit 2: heavier follow-up slam + crit chime
    this.playTone(180, 0.18, 'sine', 0.38, 0.075, 40, 0.003);
    this.playNoise(0.13, 0.26, 0.075, 'bandpass', 3400, 7200, 1.7);
    this.playTone(580, 0.14, 'sawtooth', 0.15, 0.075, 210, 0.003);
    this.playBellNote(783.99, 0.18, 0.15, 0.06);
    this.playBellNote(1046.5, 0.26, 0.17, 0.11);
    this.playBellNote(1567.98, 0.34, 0.15, 0.16);
  }

  /** Heavy Soulburn S3 anime energy charge + earth-shattering sub-drop + crit ring */
  public bossHitSoulburn(): void {
    this.duckBgm(1350);
    // High-energy rising laser charge
    this.playTone(240, 0.16, 'sawtooth', 0.16, 0, 1320, 0.01);
    this.playTone(480, 0.16, 'triangle', 0.12, 0, 1760, 0.01);
    this.playNoise(0.15, 0.18, 0, 'bandpass', 1000, 5200, 1.5);
    // Massive cleave explosion
    this.playTone(170, 0.52, 'sine', 0.42, 0.13, 28, 0.004);
    this.playTone(115, 0.44, 'sawtooth', 0.22, 0.13, 36, 0.004);
    this.playNoise(0.38, 0.32, 0.13, 'lowpass', 2400, 180, 0.8);
    this.playNoise(0.22, 0.22, 0.14, 'highpass', 3600);
    // Shimmering critical ring
    this.playBellNote(880, 0.32, 0.18, 0.14);
    this.playBellNote(1318.51, 0.42, 0.18, 0.19);
    this.playBellNote(1760, 0.48, 0.14, 0.25);
  }

  /** Explosive KO finisher for LAST HIT */
  public bossHitLastHit(): void {
    this.duckBgm(2200);
    this.playTone(165, 0.75, 'sine', 0.44, 0, 24, 0.003);
    this.playTone(110, 0.65, 'sawtooth', 0.24, 0.01, 28, 0.005);
    this.playNoise(0.58, 0.34, 0, 'lowpass', 2400, 140, 0.75);
    this.playNoise(0.34, 0.24, 0.06, 'highpass', 3000);
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    fanfare.forEach((n, i) => this.playBellNote(n, 0.42, 0.16, 0.16 + i * 0.065));
  }

  /** Deep ominous roar when Boss enters Enrage (<= 30% HP) */
  public bossEnrage(): void {
    this.duckBgm(1300);
    this.playTone(145, 0.72, 'sawtooth', 0.16, 0, 52, 0.06);
    this.playTone(153, 0.68, 'sawtooth', 0.12, 0.02, 58, 0.06);
    this.playNoise(0.65, 0.18, 0.02, 'lowpass', 950, 190, 2.2);
    this.playTone(72, 0.75, 'sine', 0.22, 0, 36, 0.05);
  }

  public playBossHitSfx(kind: 'NORMAL' | 'DUAL' | 'SOULBURN' | 'LAST_HIT'): void {
    switch (kind) {
      case 'LAST_HIT':
        this.bossHitLastHit();
        break;
      case 'SOULBURN':
        this.bossHitSoulburn();
        break;
      case 'DUAL':
        this.bossHitDual();
        break;
      default:
        this.bossHitNormal();
        break;
    }
  }

  /** Round 5: Shimmering Golden Gift Morph Chime */
  public goldenMorph(): void {
    this.duckBgm(1100);
    [783.99, 1046.5, 1318.51, 1567.98, 2093].forEach((f, i) =>
      this.playBellNote(f, 0.28, 0.16, i * 0.055)
    );
    this.playNoise(0.24, 0.1, 0.12, 'highpass', 5400);
  }

  /** Round Victory Celebration Fanfare (brass + bells + firework sparkles) */
  public roundVictoryFanfare(): void {
    this.duckBgm(2600);
    // Punchy timpani intro
    [0, 0.09, 0.18].forEach((t, i) =>
      this.playTone(110 + i * 20, 0.14, 'sine', 0.28, t, 46, 0.004)
    );
    // Triumphant arcade victory arpeggio
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51, 1567.98];
    const times = [0.24, 0.34, 0.44, 0.56, 0.72, 0.82, 0.96, 1.12];
    const durs = [0.14, 0.14, 0.16, 0.22, 0.12, 0.18, 0.28, 0.75];
    melody.forEach((f, i) => {
      this.playBellNote(f, durs[i], 0.18, times[i]);
      this.playTone(f * 0.5, durs[i], 'triangle', 0.11, times[i]);
    });
    // Firework pops
    this.playNoise(0.22, 0.12, 0.56, 'highpass', 4800);
    this.playNoise(0.26, 0.14, 1.12, 'highpass', 5200);
    this.playTone(130.81, 0.45, 'sine', 0.28, 1.12, 44, 0.004);
  }

  /** Round 3: Territory Tile Steal Clash */
  public territorySteal(): void {
    this.playNoise(0.08, 0.16, 0, 'bandpass', 2600, 5200, 1.8);
    this.playTone(587.33, 0.09, 'square', 0.11, 0, 880, 0.003);
    this.playBellNote(1174.66, 0.18, 0.14, 0.04);
  }

  /** Round 6: Greed Feast Dramatic Card Flip */
  public feastReveal(): void {
    this.duckBgm(1200);
    this.playNoise(0.14, 0.15, 0, 'bandpass', 1400, 4200, 1.5);
    this.playTone(140, 0.28, 'sine', 0.3, 0.08, 42, 0.004);
    this.playBellNote(659.25, 0.2, 0.15, 0.08);
    this.playBellNote(987.77, 0.28, 0.16, 0.16);
  }

  /** Round 1: Quiz Answer Reveal Chime */
  public quizReveal(): void {
    this.playBellNote(587.33, 0.14, 0.14, 0);
    this.playBellNote(880, 0.18, 0.16, 0.07);
    this.playBellNote(1174.66, 0.28, 0.17, 0.14);
  }

  /** Round 2: Olympia Horizontal Row Flip Chime */
  public obstacleFlip(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.playBellNote(f, 0.18, 0.14, i * 0.055)
    );
  }

  public playEventSfx(sfx?: GameSfxId): void {
    if (!sfx) return;
    switch (sfx) {
      case 'correct':
        this.correct();
        break;
      case 'dual':
        this.dualAttack();
        break;
      case 'victory':
        this.victory();
        break;
      case 'wrong':
        this.failER();
        break;
      case 'buzz':
        this.buzzer();
        break;
      case 'timeup':
        this.timeUp();
        break;
      case 'start':
        this.roundStart();
        break;
      case 'soulburn':
        this.soulburn();
        break;
      case 'shatter':
        this.shatter();
        break;
      case 'lock':
        this.lock();
        break;
      case 'boom':
        this.boom();
        break;
      case 'airhorn':
        this.airhorn();
        break;
      case 'drumroll':
        this.drumroll();
        break;
      case 'applause':
        this.applause();
        break;
      case 'gasp':
        this.gasp();
        break;
      case 'rimshot':
        this.rimshot();
        break;
      case 'sleigh':
        this.sleigh();
        break;
      case 'snowball':
        this.snowball();
        break;
      case 'heartbeat':
        this.heartbeat();
        break;
      case 'boss_hit':
        this.bossHitNormal();
        break;
      case 'boss_dual':
        this.bossHitDual();
        break;
      case 'boss_soulburn':
        this.bossHitSoulburn();
        break;
      case 'boss_lasthit':
        this.bossHitLastHit();
        break;
      case 'boss_roar':
        this.bossEnrage();
        break;
      case 'r8_correct':
        this.r8Correct();
        break;
      case 'r8_wrong':
        this.r8Wrong();
        break;
      case 'r8_soulburn_hit':
        this.r8SoulburnHit();
        break;
      case 'r8_soulburn_fail':
        this.r8SoulburnFail();
        break;
      case 'r8_steal_ok':
        this.r8StealOk();
        break;
      case 'r8_steal_fail':
        this.r8StealFail();
        break;
      case 'r8_reveal':
        this.r8Reveal();
        break;
      case 'bomb_event':
        this.bombEvent();
        break;
      case 'bomb_pass':
        this.bombPass();
        break;
      case 'feast_safe':
        this.feastSafe();
        break;
      case 'feast_boom':
        this.feastBoom();
        break;
      case 'feast_reveal':
        this.feastReveal();
        break;
      case 'golden_morph':
        this.goldenMorph();
        break;
      case 'round_victory':
        this.roundVictoryFanfare();
        break;
      case 'territory_steal':
        this.territorySteal();
        break;
      case 'quiz_reveal':
        this.quizReveal();
        break;
      case 'obstacle_flip':
        this.obstacleFlip();
        break;
      case 'split_both_split':
        this.splitStealBothSplit();
        break;
      case 'split_one_steal':
        this.splitStealOneSteal();
        break;
      case 'split_both_steal':
        this.splitStealBothSteal();
        break;
    }
  }
}

export const soundFX = new SoundFX();
