// French phone-number helpers: validate, format, and decompose a 10-digit number
// (`0X XX XX XX XX`) into the pairs / digits used by the trainers.
import { numberWord, digitWord, pairWord } from './frenchNumbers';

/** A French number is 10 digits starting with 0. */
export const PHONE_LENGTH = 10;

/** Keep only the digits from arbitrary user input. */
export function onlyDigits(input: string): string {
  return input.replace(/\D+/g, '');
}

/**
 * Normalise common input shapes to the canonical 10-digit national form:
 *   "+33 6 12 …" / "0033 6 …" → "06 …"; spaces/dots/dashes ignored.
 * Returns the 10-digit string, or null if it can't be made into a valid FR number.
 */
export function normalizePhone(input: string): string | null {
  let digits = onlyDigits(input);

  // International forms → national: 0033XXXXXXXXX or 33XXXXXXXXX (9 national digits after 33).
  if (digits.startsWith('0033')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('33') && digits.length === 11) digits = '0' + digits.slice(2);

  return isValidPhone(digits) ? digits : null;
}

/** True for exactly 10 digits beginning with 0. */
export function isValidPhone(digits: string): boolean {
  return /^0\d{9}$/.test(digits);
}

/** Format 10 digits as "0X XX XX XX XX" (partial input is grouped as far as it goes). */
export function formatPhone(digits: string): string {
  return (digits.match(/\d{1,2}/g) ?? []).join(' ');
}

/** Split a 10-digit number into its five two-digit pair values, e.g. "0612…" → [6, 12, …]. */
export function toPairs(digits: string): number[] {
  const pairs: number[] = [];
  for (let i = 0; i < digits.length; i += 2) pairs.push(Number(digits.slice(i, i + 2)));
  return pairs;
}

/** Split a number into its individual digit values. */
export function toDigits(digits: string): number[] {
  return digits.split('').map(Number);
}

/** A pair is "hard" when it falls in the 70–99 range (the soixante-dix / quatre-vingt zone). */
export function isHardPair(value: number): boolean {
  return value >= 70 && value <= 99;
}

export type ReadStyle = 'pairs' | 'digits';

/** One spoken token of a number: its numeric value, French words, and clip id to play. */
export interface SpokenToken {
  /** Numeric value (0–99 for pairs, 0–9 for digits). */
  value: number;
  /** Original two-digit string for pairs ("06"), single digit for digits ("6"). */
  text: string;
  /** French spelling shown as a hint (e.g. "soixante et onze", "zéro six"). */
  words: string;
  /** Audio clip id without extension: "p71" for pairs, "d6" for digits. */
  clip: string;
  /** True only for pairs in 70–99. */
  hard: boolean;
}

/** Break a number into the ordered tokens to speak/show for the chosen reading style. */
export function tokenize(digits: string, style: ReadStyle): SpokenToken[] {
  if (style === 'digits') {
    return toDigits(digits).map((value) => ({
      value,
      text: String(value),
      words: digitWord(value),
      clip: `d${value}`,
      hard: false,
    }));
  }
  return toPairs(digits).map((value) => ({
    value,
    text: String(value).padStart(2, '0'),
    words: pairWord(value),
    clip: `p${String(value).padStart(2, '0')}`,
    hard: isHardPair(value),
  }));
}

/** Hard pairs (70–99) present in a number, de-duplicated, in order of appearance. */
export function hardPairsOf(digits: string): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  for (const v of toPairs(digits)) {
    if (isHardPair(v) && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

/** French words for an arbitrary pair value (re-exported for convenience). */
export { numberWord, pairWord, digitWord };

const MOBILE_PREFIXES = ['06', '07'] as const;
const LANDLINE_PREFIXES = ['01', '02', '03', '04', '05', '09'] as const;

function randomInt(maxExclusive: number): number {
  return Math.floor(Math.random() * maxExclusive);
}

function pick<T>(arr: readonly T[]): T {
  return arr[randomInt(arr.length)];
}

/**
 * Generate a realistic random French number (10 digits, valid prefix).
 * `opts.hardBias` (0–1) nudges the remaining pairs toward the tricky 70–99 range
 * so practice numbers exercise the hard zone.
 */
export function randomPhone(opts: { mobile?: boolean; hardBias?: number } = {}): string {
  const { mobile = Math.random() < 0.6, hardBias = 0 } = opts;
  const prefix = mobile ? pick(MOBILE_PREFIXES) : pick(LANDLINE_PREFIXES);

  let out = prefix;
  for (let i = 0; i < 4; i++) {
    const value = Math.random() < hardBias ? 70 + randomInt(30) : randomInt(100);
    out += String(value).padStart(2, '0');
  }
  return out;
}

/** Generate a random hard pair value (70–99). */
export function randomHardPair(): number {
  return 70 + randomInt(30);
}

/** Generate a random pair value (0–99). */
export function randomPair(): number {
  return randomInt(100);
}

/** Fisher–Yates shuffle, returning a new array. */
export function shuffle<T>(arr: readonly T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Build multiple-choice options for a quiz round: the target plus distinct
 * distractors (biased toward the hard zone when the target is hard), shuffled.
 */
export function buildQuizOptions(target: number, count = 4): number[] {
  const set = new Set<number>([target]);
  while (set.size < count) {
    set.add(target >= 70 && Math.random() < 0.7 ? randomHardPair() : randomPair());
  }
  return shuffle([...set]);
}

/**
 * Build a distinct sprint deck of hard pairs: the required values (e.g. those
 * from the user's number) topped up with random 70–99 pairs, shuffled.
 */
export function buildHardDeck(required: readonly number[], size: number): number[] {
  const set = new Set<number>(required.filter(isHardPair));
  while (set.size < size) set.add(randomHardPair());
  return shuffle([...set]);
}

/** A shuffled set of distinct values from [min, max] (capped at the range size). */
export function sampleDistinct(min: number, max: number, count: number): number[] {
  const span = max - min + 1;
  const n = Math.min(count, span);
  const set = new Set<number>();
  while (set.size < n) set.add(min + randomInt(span));
  return shuffle([...set]);
}

/** Audio clip id for a standalone number: a digit clip below 10 ("six"), else the number clip. */
export function clipForNumber(n: number): string {
  return n < 10 ? `d${n}` : `p${String(n).padStart(2, '0')}`;
}
