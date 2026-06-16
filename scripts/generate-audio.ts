// Generate the bundled French voiceover clips into public/audio/.
//
//   p00.mp3 … p99.mp3  — pairs as said in a phone number ("zéro six", "soixante et onze")
//   d0.mp3  … d9.mp3   — single digits ("zéro" … "neuf")
//
// Uses the free Google Translate TTS endpoint (no API key). Idempotent: existing
// non-empty clips are skipped (pass --force to regenerate). The TTS engine lives
// only in this file — swap it for a premium/offline one without touching the app.
//
//   bun run gen:audio            # fill in missing clips
//   bun run gen:audio --force    # regenerate everything
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { pairWord, digitWord } from '../src/lib/core/frenchNumbers';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const THROTTLE_MS = 350; // polite delay between requests
const MAX_ATTEMPTS = 3;

interface Clip {
  id: string;
  text: string;
}

function buildClips(): Clip[] {
  const clips: Clip[] = [];
  for (let v = 0; v <= 99; v++) {
    clips.push({ id: `p${String(v).padStart(2, '0')}`, text: pairWord(v) });
  }
  for (let d = 0; d <= 9; d++) {
    clips.push({ id: `d${d}`, text: digitWord(d) });
  }
  return clips;
}

function ttsUrl(text: string): string {
  const q = encodeURIComponent(text);
  return (
    'https://translate.google.com/translate_tts?ie=UTF-8&tl=fr&client=tw-ob' +
    `&total=1&idx=0&textlen=${text.length}&q=${q}`
  );
}

async function fetchClip(text: string): Promise<ArrayBuffer> {
  const res = await fetch(ttsUrl(text), {
    headers: { 'User-Agent': USER_AGENT, Referer: 'https://translate.google.com/' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  // A real mp3 is comfortably larger than this; tiny payloads mean an error page.
  if (buf.byteLength < 500) throw new Error(`слишком маленький ответ (${buf.byteLength} б)`);
  return buf;
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });
  const force = process.argv.includes('--force');
  const clips = buildClips();

  let made = 0;
  let skipped = 0;
  const failed: string[] = [];

  for (const clip of clips) {
    const path = join(OUT_DIR, `${clip.id}.mp3`);
    const file = Bun.file(path);
    if (!force && (await file.exists()) && file.size > 0) {
      skipped++;
      continue;
    }

    let saved = false;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS && !saved; attempt++) {
      try {
        const buf = await fetchClip(clip.text);
        await Bun.write(path, buf);
        made++;
        saved = true;
        console.log(`✓ ${clip.id}  «${clip.text}»  ${(buf.byteLength / 1024).toFixed(1)} КБ`);
      } catch (err) {
        if (attempt === MAX_ATTEMPTS) {
          failed.push(`${clip.id} («${clip.text}»): ${String(err)}`);
        } else {
          await delay(800 * attempt); // back off before retrying
        }
      }
    }
    await delay(THROTTLE_MS);
  }

  console.log(
    `\nГотово: создано ${made}, пропущено ${skipped}, всего ${clips.length}, ошибок ${failed.length}.`,
  );
  if (failed.length) {
    console.error('\n❌ Не удалось получить клипы:');
    for (const f of failed) console.error(`  - ${f}`);
    console.error(
      '\nПерезапусти `bun run gen:audio` — успешные клипы уже сохранены и будут пропущены.',
    );
    process.exit(1);
  }
}

await main();
