// App-wide reactive state (Svelte 5 runes) with localStorage persistence.
// See AGENTS.md → State & persistence: additive changes default cleanly for old
// saves; bump the version key only for breaking shape changes.
import { isValidPhone, type ReadStyle } from '../core/phone';

const STORAGE_KEY = 'allo-numero:v1';
const HISTORY_KEY = 'allo-numero:view';

export type View = 'setup' | 'home' | 'coach' | 'quiz' | 'dictation' | 'sprint';

const VIEWS = [
  'setup',
  'home',
  'coach',
  'quiz',
  'dictation',
  'sprint',
] as const satisfies readonly View[];

interface Persisted {
  phone: string;
  style: ReadStyle;
  quizBest: number;
  dictationBestMs: number | null;
  sprintBestMs: number | null;
}

interface HistorySnapshot {
  view: View;
  index: number;
}

type NavigationMode = 'push' | 'replace';

const DEFAULTS: Persisted = {
  phone: '',
  style: 'pairs',
  quizBest: 0,
  dictationBestMs: null,
  sprintBestMs: null,
};

function isView(value: unknown): value is View {
  return typeof value === 'string' && VIEWS.includes(value as View);
}

function readHistorySnapshot(state: unknown): HistorySnapshot | null {
  if (!state || typeof state !== 'object') return null;
  const snapshot = (state as Record<string, unknown>)[HISTORY_KEY];
  if (!snapshot || typeof snapshot !== 'object') return null;

  const { view, index } = snapshot as Record<string, unknown>;
  if (!isView(view) || typeof index !== 'number') return null;
  return { view, index };
}

function loadPersisted(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<Persisted>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return { ...DEFAULTS };
  }
}

class AppStore {
  phone = $state('');
  style = $state<ReadStyle>('pairs');
  quizBest = $state(0);
  dictationBestMs = $state<number | null>(null);
  sprintBestMs = $state<number | null>(null);
  /** Current screen — runtime only, not persisted. */
  view = $state<View>('setup');
  private historyIndex = 0;

  constructor() {
    const p = loadPersisted();
    this.phone = p.phone;
    this.style = p.style;
    this.quizBest = p.quizBest;
    this.dictationBestMs = p.dictationBestMs;
    this.sprintBestMs = p.sprintBestMs;
    const defaultView = isValidPhone(p.phone) ? 'home' : 'setup';
    const snapshot = readHistorySnapshot(history.state);
    this.historyIndex = snapshot?.index ?? 0;
    this.view = this.resolveView(snapshot?.view ?? defaultView);
    this.writeHistory('replace', this.view);
    window.addEventListener('popstate', (event) => this.applyHistory(event.state));

    // Persist whenever any tracked field changes.
    $effect.root(() => {
      $effect(() => {
        const data: Persisted = {
          phone: this.phone,
          style: this.style,
          quizBest: this.quizBest,
          dictationBestMs: this.dictationBestMs,
          sprintBestMs: this.sprintBestMs,
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {
          // storage unavailable / full — non-fatal
        }
      });
    });
  }

  get hasPhone(): boolean {
    return isValidPhone(this.phone);
  }

  savePhone(digits: string): void {
    this.phone = digits;
    this.navigate('home', 'replace');
  }

  go(view: View, options: { replace?: boolean } = {}): void {
    this.navigate(view, options.replace ? 'replace' : 'push');
  }

  back(fallback: View): void {
    if (this.historyIndex > 0) {
      history.back();
      return;
    }
    this.navigate(fallback, 'replace');
  }

  recordQuizStreak(streak: number): void {
    if (streak > this.quizBest) this.quizBest = streak;
  }

  recordDictationTime(ms: number): void {
    if (this.dictationBestMs === null || ms < this.dictationBestMs) this.dictationBestMs = ms;
  }

  recordSprintTime(ms: number): void {
    if (this.sprintBestMs === null || ms < this.sprintBestMs) this.sprintBestMs = ms;
  }

  private applyHistory(state: unknown): void {
    const snapshot = readHistorySnapshot(state);
    this.historyIndex = snapshot?.index ?? 0;
    this.view = this.resolveView(snapshot?.view ?? (this.hasPhone ? 'home' : 'setup'));
  }

  private navigate(view: View, mode: NavigationMode): void {
    const nextView = this.resolveView(view);
    if (nextView === this.view) {
      if (mode === 'replace') this.writeHistory('replace', nextView);
      return;
    }

    this.view = nextView;
    this.writeHistory(mode, nextView);
  }

  private resolveView(view: View): View {
    if (view !== 'setup' && !this.hasPhone) return 'setup';
    return view;
  }

  private writeHistory(mode: NavigationMode, view: View): void {
    if (mode === 'push') this.historyIndex += 1;
    const state = history.state && typeof history.state === 'object' ? { ...history.state } : {};
    state[HISTORY_KEY] = { view, index: this.historyIndex };

    if (mode === 'push') history.pushState(state, '', window.location.href);
    else history.replaceState(state, '', window.location.href);
  }
}

/** Shared store instance for the whole app. */
export const store = new AppStore();
