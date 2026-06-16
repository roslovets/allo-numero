#!/usr/bin/env bun
/**
 * Integrity check for the bundled voiceover: every expected clip must exist and
 * be non-empty. Mirrors the spirit of a content-integrity check. Exits 1 on problems.
 * Run with `bun run audio:check`.
 */
import { statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AUDIO_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio');
const MIN_BYTES = 500; // smaller than this is almost certainly not a real clip

/** Expected clip ids: p00..p99 (pairs) + d0..d9 (digits). */
function expectedIds() {
  const ids = [];
  for (let v = 0; v <= 99; v++) ids.push(`p${String(v).padStart(2, '0')}`);
  for (let d = 0; d <= 9; d++) ids.push(`d${d}`);
  return ids;
}

const ids = expectedIds();
const errors = [];

for (const id of ids) {
  const path = join(AUDIO_DIR, `${id}.mp3`);
  try {
    const { size } = statSync(path);
    if (size < MIN_BYTES) errors.push(`${id}.mp3: слишком маленький (${size} б)`);
  } catch {
    errors.push(`${id}.mp3: отсутствует`);
  }
}

console.log(`Проверено клипов: ${ids.length} (ожидается 110).`);
if (errors.length) {
  console.error(`\n❌ проблем: ${errors.length}`);
  for (const e of errors) console.error(`  - ${e}`);
  console.error('\nЗапусти `bun run gen:audio`, чтобы создать недостающие клипы.');
  process.exit(1);
}
console.log('\n✅ вся озвучка на месте');
