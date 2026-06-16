// The single source of truth for how French numbers 0–99 are spelled out in words.
// French correctness is non-negotiable — see AGENTS.md. Edge cases that matter:
//   16 seize · 17 dix-sept · 21 vingt et un · 31 trente et un · 71 soixante et onze
//   70 soixante-dix · 80 quatre-vingts · 81 quatre-vingt-un · 91 quatre-vingt-onze
//   90 quatre-vingt-dix · 99 quatre-vingt-dix-neuf

/** Names of the single digits 0–9 (used for the digit-by-digit reading style). */
export const DIGIT_WORDS = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
] as const;

// 0–19 are irregular and listed explicitly.
const UNITS = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'dix-sept',
  'dix-huit',
  'dix-neuf',
] as const;

// Tens words for the "regular" decades (20, 30, 40, 50, 60). 70/80/90 are handled specially.
const TENS: Record<number, string> = {
  2: 'vingt',
  3: 'trente',
  4: 'quarante',
  5: 'cinquante',
  6: 'soixante',
};

/** French word for a single digit 0–9 (e.g. 6 → "six"). */
export function digitWord(d: number): string {
  return DIGIT_WORDS[d] ?? String(d);
}

/**
 * French spelling of a number 0–99 as a standalone value
 * (e.g. 71 → "soixante et onze", 80 → "quatre-vingts", 6 → "six").
 */
export function numberWord(n: number): string {
  if (n < 0 || n > 99 || !Number.isInteger(n))
    throw new RangeError(`numberWord ожидает 0–99, получил ${n}`);
  if (n < 20) return UNITS[n];

  const tens = Math.floor(n / 10);
  const unit = n % 10;

  // 70–79: built on "soixante" + (10–19). 71 → "soixante et onze".
  if (tens === 7) {
    if (unit === 1) return 'soixante et onze';
    return `soixante-${UNITS[10 + unit]}`;
  }

  // 80–89: "quatre-vingt(s)" + unit. 80 takes the plural -s; 81+ drop it; no "et".
  if (tens === 8) {
    if (unit === 0) return 'quatre-vingts';
    return `quatre-vingt-${UNITS[unit]}`;
  }

  // 90–99: "quatre-vingt" + (10–19). 91 → "quatre-vingt-onze" (no "et", no -s).
  if (tens === 9) {
    return `quatre-vingt-${UNITS[10 + unit]}`;
  }

  // 20–69 (regular decades).
  const tensWord = TENS[tens];
  if (unit === 0) return tensWord;
  if (unit === 1) return `${tensWord} et un`; // 21, 31, 41, 51, 61
  return `${tensWord}-${UNITS[unit]}`;
}

/**
 * French spelling of a two-digit *pair* as said inside a phone number.
 * A leading-zero pair is voiced "zéro X": 06 → "zéro six", 00 → "zéro zéro".
 */
export function pairWord(value: number): string {
  if (value < 0 || value > 99 || !Number.isInteger(value))
    throw new RangeError(`pairWord ожидает 0–99, получил ${value}`);
  if (value < 10) return `zéro ${DIGIT_WORDS[value]}`;
  return numberWord(value);
}
