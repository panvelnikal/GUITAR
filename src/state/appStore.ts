import { create } from 'zustand';
import type { GestureEvent, Instrument, OnboardingStage, PerformanceMode, ReadinessStatus, UxMode } from '../types';

// IMPORTANT (spec section 11): this store only holds discrete, human-scale
// state (onboarding stage, readiness flags, the occasional gesture event).
// Per-frame camera/hand-landmark data must never be written here — that
// lives in refs inside the vision layer, or every camera frame would
// trigger a full React re-render. See src/vision/HandTracker.ts.

export type Achievement =
  | 'first-strum'
  | 'first-chord'
  | 'first-song'
  | 'first-performance'
  | 'first-ukulele-song';

interface AppState {
  onboardingStage: OnboardingStage;
  uxMode: UxMode;
  performanceMode: PerformanceMode;
  instrument: Instrument | null;

  cameraStatus: ReadinessStatus;
  micStatus: ReadinessStatus;
  handTrackingStatus: ReadinessStatus;
  audioStatus: ReadinessStatus;

  lastGesture: GestureEvent | null;
  achievements: Record<Achievement, boolean>;

  helpTopicId: string | null;

  setOnboardingStage: (stage: OnboardingStage) => void;
  setUxMode: (mode: UxMode) => void;
  setPerformanceMode: (mode: PerformanceMode) => void;
  setInstrument: (instrument: Instrument) => void;

  setCameraStatus: (status: ReadinessStatus) => void;
  setMicStatus: (status: ReadinessStatus) => void;
  setHandTrackingStatus: (status: ReadinessStatus) => void;
  setAudioStatus: (status: ReadinessStatus) => void;

  recordGesture: (event: GestureEvent) => void;
  unlockAchievement: (achievement: Achievement) => void;

  openHelp: (topicId?: string) => void;
  closeHelp: () => void;

  reset: () => void;
}

const initialAchievements: Record<Achievement, boolean> = {
  'first-strum': false,
  'first-chord': false,
  'first-song': false,
  'first-performance': false,
  'first-ukulele-song': false,
};

const initialState = {
  onboardingStage: 'welcome' as OnboardingStage,
  uxMode: 'beginner' as UxMode,
  performanceMode: 'auto' as PerformanceMode,
  instrument: null as Instrument | null,
  cameraStatus: 'idle' as ReadinessStatus,
  micStatus: 'idle' as ReadinessStatus,
  handTrackingStatus: 'idle' as ReadinessStatus,
  audioStatus: 'idle' as ReadinessStatus,
  lastGesture: null as GestureEvent | null,
  achievements: initialAchievements,
  helpTopicId: null as string | null,
};

export const useAppStore = create<AppState>((set) => ({
  ...initialState,

  setOnboardingStage: (onboardingStage) => set({ onboardingStage }),
  setUxMode: (uxMode) => set({ uxMode }),
  setPerformanceMode: (performanceMode) => set({ performanceMode }),
  setInstrument: (instrument) => set({ instrument }),

  setCameraStatus: (cameraStatus) => set({ cameraStatus }),
  setMicStatus: (micStatus) => set({ micStatus }),
  setHandTrackingStatus: (handTrackingStatus) => set({ handTrackingStatus }),
  setAudioStatus: (audioStatus) => set({ audioStatus }),

  recordGesture: (lastGesture) => set({ lastGesture }),
  unlockAchievement: (achievement) =>
    set((state) => ({ achievements: { ...state.achievements, [achievement]: true } })),

  openHelp: (helpTopicId) => set({ helpTopicId: helpTopicId ?? 'index' }),
  closeHelp: () => set({ helpTopicId: null }),

  reset: () => set({ ...initialState, achievements: { ...initialAchievements } }),
}));
