// App-wide reactive state (Svelte 5 runes) with localStorage persistence.
// See AGENTS.md → State & persistence: additive changes default cleanly for old
// saves; bump the version key only for breaking shape changes.
import { isValidPhone, type ReadStyle } from '../core/phone';

const STORAGE_KEY = 'allo-numero:v1';

export type View = 'setup' | 'home' | 'shadow' | 'coach' | 'quiz' | 'sprint';

interface Persisted {
  phone: string;
  style: ReadStyle;
  quizBest: number;
  sprintBestMs: number | null;
}

const DEFAULTS: Persisted = {
  phone: '',
  style: 'pairs',
  quizBest: 0,
  sprintBestMs: null,
};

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
  sprintBestMs = $state<number | null>(null);
  /** Current screen — runtime only, not persisted. */
  view = $state<View>('setup');

  constructor() {
    const p = loadPersisted();
    this.phone = p.phone;
    this.style = p.style;
    this.quizBest = p.quizBest;
    this.sprintBestMs = p.sprintBestMs;
    this.view = isValidPhone(p.phone) ? 'home' : 'setup';

    // Persist whenever any tracked field changes.
    $effect.root(() => {
      $effect(() => {
        const data: Persisted = {
          phone: this.phone,
          style: this.style,
          quizBest: this.quizBest,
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
    this.view = 'home';
  }

  go(view: View): void {
    this.view = view;
  }

  recordQuizStreak(streak: number): void {
    if (streak > this.quizBest) this.quizBest = streak;
  }

  recordSprintTime(ms: number): void {
    if (this.sprintBestMs === null || ms < this.sprintBestMs) this.sprintBestMs = ms;
  }
}

/** Shared store instance for the whole app. */
export const store = new AppStore();
