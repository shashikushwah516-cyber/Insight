import { create } from 'zustand';
import { speechEngine } from '../utils/speechEngine';
import { soundEffects } from '../utils/soundEffects';
import type { ThemeId, TextScale, UserAccessibilityPreferences } from '../../shared/types';

export type ThemeMode = ThemeId;
export type { TextScale };

export const STUDENT_THEMES: ThemeMode[] = [
  'arctic-blue',
  'sage-green',
  'lavender-calm',
  'midnight-navy',
];

const VALID_THEMES: ThemeMode[] = [
  ...STUDENT_THEMES,
  'insight-light',
  'low-glare',
  'teal-cream',
  'liquid-glass',
  'dark',
  'high-contrast',
];

export function mapToStudentTheme(raw?: string): ThemeMode {
  if (raw && (STUDENT_THEMES as string[]).includes(raw)) {
    return raw as ThemeMode;
  }
  if (raw === 'dark' || raw === 'dark-hc' || raw === 'high-contrast' || raw === 'yellow-black') {
    return 'midnight-navy';
  }
  if (raw === 'low-glare' || raw === 'teal-cream' || raw === 'cream-dark') {
    return 'sage-green';
  }
  if (raw === 'liquid-glass') {
    return 'lavender-calm';
  }
  return 'arctic-blue';
}

type RemoteSaver = (prefs: UserAccessibilityPreferences) => Promise<void>;
let remoteSaver: RemoteSaver | null = null;
let remoteSaveTimer: ReturnType<typeof setTimeout> | null = null;

export function registerPreferencesRemoteSaver(saver: RemoteSaver | null): void {
  remoteSaver = saver;
  if (!saver && remoteSaveTimer) {
    clearTimeout(remoteSaveTimer);
    remoteSaveTimer = null;
  }
}

interface PreferencesState {
  theme: ThemeMode;
  fontSize: TextScale;
  lineHeight: 'normal' | 'relaxed' | 'loose';
  letterSpacing: 'normal' | 'wide' | 'wider';
  dyslexicFont: boolean;
  reducedMotion: boolean;
  focusHighlight: boolean;
  ttsEnabled: boolean;
  ttsRate: number;
  ttsPitch: number;
  ttsVoice: string;
  autoReadOnNavigate: boolean;
  soundEffectsEnabled: boolean;
  audioFeedbackEnabled: boolean;
  earconsEnabled: boolean;
  hapticEnabled: boolean;
  acousticStagingEnabled: boolean;
  a11yDebugMode: boolean;

  // Actions
  setTheme: (theme: ThemeMode) => void;
  setFontSize: (fontSize: TextScale) => void;
  setLineHeight: (lineHeight: 'normal' | 'relaxed' | 'loose') => void;
  setLetterSpacing: (letterSpacing: 'normal' | 'wide' | 'wider') => void;
  setDyslexicFont: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setFocusHighlight: (enabled: boolean) => void;
  setTtsEnabled: (enabled: boolean) => void;
  setTtsRate: (rate: number) => void;
  setTtsPitch: (pitch: number) => void;
  setTtsVoice: (voice: string) => void;
  setAutoReadOnNavigate: (enabled: boolean) => void;
  setSoundEffectsEnabled: (enabled: boolean) => void;
  setAudioFeedbackEnabled: (enabled: boolean) => void;
  setEarconsEnabled: (enabled: boolean) => void;
  setHapticEnabled: (enabled: boolean) => void;
  setAcousticStagingEnabled: (enabled: boolean) => void;
  setA11yDebugMode: (enabled: boolean) => void;
  syncFromServer: (prefs?: UserAccessibilityPreferences | null) => void;
  toRemotePayload: () => UserAccessibilityPreferences;
  applyToDOM: () => void;
}

const STORAGE_KEY = 'insight_a11y_prefs_v1';

function getInitialState(): Partial<PreferencesState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return {};
}

export const usePreferencesStore = create<PreferencesState>((set, get) => {
  const initial = getInitialState();

  const rawTheme = initial.theme as string | undefined;
  const isAdminPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
  const theme: ThemeMode = isAdminPath
    ? (rawTheme && VALID_THEMES.includes(rawTheme as ThemeMode) ? (rawTheme as ThemeMode) : 'insight-light')
    : mapToStudentTheme(rawTheme);
  const fontSize = initial.fontSize || 100;
  const reducedMotion = initial.reducedMotion !== undefined ? initial.reducedMotion : false;
  const focusHighlight = initial.focusHighlight !== undefined ? initial.focusHighlight : true;
  const ttsEnabled = initial.ttsEnabled !== undefined ? initial.ttsEnabled : true;
  const ttsRate = initial.ttsRate || 1.0;
  const ttsPitch = initial.ttsPitch || 1.0;
  const soundEffectsEnabled = initial.soundEffectsEnabled !== undefined ? initial.soundEffectsEnabled : true;
  const audioFeedbackEnabled = initial.audioFeedbackEnabled !== undefined ? initial.audioFeedbackEnabled : true;
  const earconsEnabled = initial.earconsEnabled !== undefined ? initial.earconsEnabled : soundEffectsEnabled;
  const hapticEnabled = initial.hapticEnabled !== undefined ? initial.hapticEnabled : true;
  const acousticStagingEnabled = initial.acousticStagingEnabled !== undefined ? initial.acousticStagingEnabled : true;
  const a11yDebugMode = initial.a11yDebugMode !== undefined ? initial.a11yDebugMode : false;
  const autoReadOnNavigate = initial.autoReadOnNavigate !== undefined ? initial.autoReadOnNavigate : true;

  // Sync external engines
  speechEngine.enabled = ttsEnabled;
  speechEngine.rate = ttsRate;
  speechEngine.pitch = ttsPitch;
  speechEngine.selectedVoiceURI = initial.ttsVoice || '';
  soundEffects.enabled = soundEffectsEnabled && audioFeedbackEnabled && earconsEnabled;

  const buildRemotePayload = (override?: Partial<PreferencesState>): UserAccessibilityPreferences => {
    const current = get();
    return {
      theme: override?.theme ?? current.theme,
      fontSize: override?.fontSize ?? current.fontSize,
      lineHeight: override?.lineHeight ?? current.lineHeight,
      letterSpacing: override?.letterSpacing ?? current.letterSpacing,
      dyslexicFont: override?.dyslexicFont ?? current.dyslexicFont,
      reducedMotion: override?.reducedMotion ?? current.reducedMotion,
      focusHighlight: override?.focusHighlight ?? current.focusHighlight,
      ttsEnabled: override?.ttsEnabled ?? current.ttsEnabled,
      ttsRate: override?.ttsRate ?? current.ttsRate,
      ttsPitch: override?.ttsPitch ?? current.ttsPitch,
      ttsVoice: override?.ttsVoice ?? current.ttsVoice,
      autoReadOnNavigate: override?.autoReadOnNavigate ?? current.autoReadOnNavigate,
      soundEffectsEnabled: override?.soundEffectsEnabled ?? current.soundEffectsEnabled,
      audioFeedbackEnabled: override?.audioFeedbackEnabled ?? current.audioFeedbackEnabled,
      earconsEnabled: override?.earconsEnabled ?? current.earconsEnabled,
      hapticEnabled: override?.hapticEnabled ?? current.hapticEnabled,
      acousticStagingEnabled: override?.acousticStagingEnabled ?? current.acousticStagingEnabled,
    };
  };

  const saveState = (updated: Partial<PreferencesState>, skipRemote = false) => {
    try {
      const current = get();
      const payload = {
        ...buildRemotePayload(updated),
        a11yDebugMode: updated.a11yDebugMode ?? current.a11yDebugMode,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      if (!skipRemote && remoteSaver) {
        const saver = remoteSaver;
        const remotePayload = buildRemotePayload(updated);
        if (remoteSaveTimer) clearTimeout(remoteSaveTimer);
        remoteSaveTimer = setTimeout(() => {
          remoteSaveTimer = null;
          void saver(remotePayload).catch(() => {
            // Local storage remains updated; ignore transient background save errors
          });
        }, 350);
      }
    } catch {
      // ignore
    }
  };

  const applyDOMStyles = () => {
    if (typeof document === 'undefined') return;
    const {
      theme,
      fontSize,
      lineHeight,
      letterSpacing,
      dyslexicFont,
      reducedMotion,
      focusHighlight,
    } = get();

    // Set data-theme on both root and body for resilient CSS selector matching
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-line-height', lineHeight);
    document.documentElement.setAttribute('data-letter-spacing', letterSpacing);
    document.documentElement.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false');
    document.documentElement.setAttribute('data-focus-highlight', focusHighlight ? 'true' : 'false');

    // Sync Tailwind darkMode class and native color-scheme
    const isDark = theme === 'dark' || theme === 'high-contrast' || theme === 'midnight-navy';
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }

    document.documentElement.style.setProperty('--font-scale', `${fontSize / 100}`);

    if (dyslexicFont) {
      document.body.classList.add('font-accessible');
    } else {
      document.body.classList.remove('font-accessible');
    }
  };

  return {
    theme,
    fontSize,
    lineHeight: initial.lineHeight || 'normal',
    letterSpacing: initial.letterSpacing || 'normal',
    dyslexicFont: initial.dyslexicFont || false,
    reducedMotion,
    focusHighlight,
    ttsEnabled,
    ttsRate,
    ttsPitch,
    ttsVoice: initial.ttsVoice || '',
    autoReadOnNavigate,
    soundEffectsEnabled,
    audioFeedbackEnabled,
    earconsEnabled,
    hapticEnabled,
    acousticStagingEnabled,
    a11yDebugMode,

    setTheme: (theme) => {
      set({ theme });
      saveState({ theme });
      get().applyToDOM();
    },

    setFontSize: (fontSize) => {
      set({ fontSize });
      saveState({ fontSize });
      get().applyToDOM();
    },

    setLineHeight: (lineHeight) => {
      set({ lineHeight });
      saveState({ lineHeight });
      get().applyToDOM();
    },

    setLetterSpacing: (letterSpacing) => {
      set({ letterSpacing });
      saveState({ letterSpacing });
      get().applyToDOM();
    },

    setDyslexicFont: (dyslexicFont) => {
      set({ dyslexicFont });
      saveState({ dyslexicFont });
      get().applyToDOM();
    },

    setReducedMotion: (reducedMotion) => {
      set({ reducedMotion });
      saveState({ reducedMotion });
      get().applyToDOM();
    },

    setFocusHighlight: (focusHighlight) => {
      set({ focusHighlight });
      saveState({ focusHighlight });
      get().applyToDOM();
    },

    setTtsEnabled: (ttsEnabled) => {
      speechEngine.enabled = ttsEnabled;
      if (!ttsEnabled) speechEngine.stop();
      set({ ttsEnabled });
      saveState({ ttsEnabled });
    },

    setTtsRate: (ttsRate) => {
      speechEngine.rate = ttsRate;
      set({ ttsRate });
      saveState({ ttsRate });
    },

    setTtsPitch: (ttsPitch) => {
      speechEngine.pitch = ttsPitch;
      set({ ttsPitch });
      saveState({ ttsPitch });
    },

    setTtsVoice: (ttsVoice) => {
      speechEngine.selectedVoiceURI = ttsVoice;
      set({ ttsVoice });
      saveState({ ttsVoice });
    },

    setAutoReadOnNavigate: (autoReadOnNavigate) => {
      set({ autoReadOnNavigate });
      saveState({ autoReadOnNavigate });
    },

    setSoundEffectsEnabled: (soundEffectsEnabled) => {
      soundEffects.enabled = soundEffectsEnabled;
      set({ soundEffectsEnabled, earconsEnabled: soundEffectsEnabled });
      saveState({ soundEffectsEnabled, earconsEnabled: soundEffectsEnabled });
    },

    setAudioFeedbackEnabled: (audioFeedbackEnabled) => {
      set({ audioFeedbackEnabled });
      saveState({ audioFeedbackEnabled });
    },

    setEarconsEnabled: (earconsEnabled) => {
      set({ earconsEnabled, soundEffectsEnabled: earconsEnabled });
      soundEffects.enabled = earconsEnabled;
      saveState({ earconsEnabled, soundEffectsEnabled: earconsEnabled });
    },

    setHapticEnabled: (hapticEnabled) => {
      set({ hapticEnabled });
      saveState({ hapticEnabled });
    },

    setAcousticStagingEnabled: (acousticStagingEnabled) => {
      set({ acousticStagingEnabled });
      saveState({ acousticStagingEnabled });
    },

    setA11yDebugMode: (a11yDebugMode) => {
      set({ a11yDebugMode });
      saveState({ a11yDebugMode });
    },

    toRemotePayload: () => buildRemotePayload(),

    syncFromServer: (prefs) => {
      if (!prefs || Object.keys(prefs).length === 0) return;
      const patch: Partial<PreferencesState> = {};
      if (prefs.theme && VALID_THEMES.includes(prefs.theme)) {
        patch.theme = mapToStudentTheme(prefs.theme);
      }
      if (prefs.fontSize && ([100, 125, 150, 175, 200] as TextScale[]).includes(prefs.fontSize)) {
        patch.fontSize = prefs.fontSize;
      }
      if (prefs.lineHeight) patch.lineHeight = prefs.lineHeight;
      if (prefs.letterSpacing) patch.letterSpacing = prefs.letterSpacing;
      if (typeof prefs.dyslexicFont === 'boolean') patch.dyslexicFont = prefs.dyslexicFont;
      if (typeof prefs.reducedMotion === 'boolean') patch.reducedMotion = prefs.reducedMotion;
      if (typeof prefs.focusHighlight === 'boolean') patch.focusHighlight = prefs.focusHighlight;
      if (typeof prefs.ttsEnabled === 'boolean') {
        patch.ttsEnabled = prefs.ttsEnabled;
        speechEngine.enabled = prefs.ttsEnabled;
      }
      if (typeof prefs.ttsRate === 'number') {
        patch.ttsRate = prefs.ttsRate;
        speechEngine.rate = prefs.ttsRate;
      }
      if (typeof prefs.ttsPitch === 'number') {
        patch.ttsPitch = prefs.ttsPitch;
        speechEngine.pitch = prefs.ttsPitch;
      }
      if (typeof prefs.ttsVoice === 'string') {
        patch.ttsVoice = prefs.ttsVoice;
        speechEngine.selectedVoiceURI = prefs.ttsVoice;
      }
      if (typeof prefs.autoReadOnNavigate === 'boolean') patch.autoReadOnNavigate = prefs.autoReadOnNavigate;
      if (typeof prefs.soundEffectsEnabled === 'boolean') patch.soundEffectsEnabled = prefs.soundEffectsEnabled;
      if (typeof prefs.audioFeedbackEnabled === 'boolean') patch.audioFeedbackEnabled = prefs.audioFeedbackEnabled;
      if (typeof prefs.earconsEnabled === 'boolean') {
        patch.earconsEnabled = prefs.earconsEnabled;
        soundEffects.enabled = prefs.earconsEnabled;
      }
      if (typeof prefs.hapticEnabled === 'boolean') patch.hapticEnabled = prefs.hapticEnabled;
      if (typeof prefs.acousticStagingEnabled === 'boolean') patch.acousticStagingEnabled = prefs.acousticStagingEnabled;
      if (Object.keys(patch).length > 0) {
        set(patch);
        saveState(patch, true);
        get().applyToDOM();
      }
    },

    applyToDOM: applyDOMStyles,
  };
});

// Immediately apply theme and font scaling to DOM on startup without waiting for component mount
if (typeof window !== 'undefined') {
  try {
    usePreferencesStore.getState().applyToDOM();
  } catch {
    // Failsafe for SSR or test environments
  }
}
