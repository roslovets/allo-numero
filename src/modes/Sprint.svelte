<script lang="ts">
  import { onDestroy } from 'svelte';
  import { fade } from 'svelte/transition';
  import confetti from 'canvas-confetti';

  import { hardPairsOf, buildHardDeck, sampleDistinct, clipForNumber } from '../lib/core/phone';
  import { numberWord } from '../lib/core/frenchNumbers';
  import { audio } from '../lib/core/audio';
  import { store } from '../lib/stores/state.svelte';

  type Scope = 'hard' | 'all' | 'digits';

  const SCOPES: { key: Scope; label: string; blurb: string }[] = [
    { key: 'hard', label: 'Сложные 70–99', blurb: 'soixante-dix, quatre-vingts — самое коварное' },
    { key: 'all', label: 'Числа 0–99', blurb: 'весь диапазон двузначных чисел' },
    { key: 'digits', label: 'Цифры 0–9', blurb: 'отдельные цифры' },
  ];
  const DECK_SIZE = 8;

  let scope = $state<Scope>('hard');
  let started = $state(false);
  let finished = $state(false);
  let deck = $state<number[]>([]);
  let total = $state(0);
  let knownCount = $state(0);
  let revealed = $state(false);
  let elapsed = $state(0);
  let finalMs = $state<number | null>(null);
  let startMs = 0;

  let current = $derived(deck.length ? deck[0] : null);
  let ownHard = $derived(hardPairsOf(store.phone));
  let scopeBlurb = $derived(SCOPES.find((s) => s.key === scope)?.blurb ?? '');

  function buildDeck(): number[] {
    if (scope === 'hard') return buildHardDeck(ownHard, DECK_SIZE);
    if (scope === 'digits') return sampleDistinct(0, 9, 10);
    return sampleDistinct(0, 99, DECK_SIZE);
  }

  function start(): void {
    deck = buildDeck();
    total = deck.length;
    knownCount = 0;
    revealed = false;
    finished = false;
    finalMs = null;
    elapsed = 0;
    startMs = performance.now();
    started = true;
  }

  async function listen(): Promise<void> {
    if (current === null) return;
    revealed = true;
    await audio.playClip(clipForNumber(current));
  }

  function advance(known: boolean): void {
    const [cur, ...rest] = deck;
    deck = known ? rest : [...rest, cur];
    revealed = false;
    if (deck.length === 0) finish();
  }

  function finish(): void {
    finished = true;
    finalMs = performance.now() - startMs;
    store.recordSprintTime(finalMs);
    try {
      confetti({
        particleCount: 110,
        spread: 90,
        origin: { y: 0.6 },
        disableForReducedMotion: true,
      });
    } catch {
      // non-essential
    }
  }

  function know(): void {
    knownCount += 1;
    advance(true);
  }

  // Live timer while playing.
  $effect(() => {
    if (!started || finished) return;
    const id = setInterval(() => (elapsed = performance.now() - startMs), 100);
    return () => clearInterval(id);
  });

  onDestroy(() => audio.stop());

  const fmt = (ms: number): string => `${(ms / 1000).toFixed(1)} с`;
</script>

<div class="flex flex-col items-center gap-7 text-center">
  {#if !started}
    <section class="card bg-base-200 w-full max-w-md shadow-xl">
      <div class="card-body items-center gap-4 py-10">
        <span class="text-5xl">🔢</span>
        <h2 class="font-display text-2xl font-extrabold">Тренажёр чисел</h2>
        <p class="text-base-content/70 text-sm">
          Смотри число, скажи вслух, проверь себя и отметь «знаю». Пройди колоду как можно быстрее.
        </p>

        <div class="join">
          {#each SCOPES as s (s.key)}
            <button
              class="btn join-item btn-sm"
              class:btn-active={scope === s.key}
              onclick={() => (scope = s.key)}
            >
              {s.label}
            </button>
          {/each}
        </div>
        <p class="text-base-content/50 text-xs">{scopeBlurb}</p>

        {#if scope === 'hard' && ownHard.length}
          <p class="text-base-content/50 text-xs">
            Из твоего номера: <b class="tnum font-mono">{ownHard.join(', ')}</b> + случайные.
          </p>
        {/if}

        <button class="btn btn-primary btn-lg" onclick={start}>Поехали →</button>
      </div>
    </section>
  {:else if finished}
    <section class="card bg-base-200 w-full max-w-md shadow-xl">
      <div class="card-body items-center gap-3 py-10">
        <span class="text-5xl">🏁</span>
        <h2 class="font-display text-2xl font-extrabold">Готово!</h2>
        <p class="text-base-content/70">
          Время: <b class="font-display text-2xl">{fmt(finalMs ?? 0)}</b>
        </p>
        <p class="text-base-content/60 text-sm">
          Лучшее время: <b>{store.sprintBestMs === null ? '—' : fmt(store.sprintBestMs)}</b>
        </p>
        <div class="mt-2 flex gap-2">
          <button class="btn btn-primary" onclick={start}>🔁 Ещё раз</button>
          <button class="btn btn-ghost" onclick={() => (started = false)}>Сменить набор</button>
        </div>
      </div>
    </section>
  {:else}
    <div class="flex w-full max-w-md items-center justify-between text-sm">
      <span class="text-base-content/70">{knownCount} / {total}</span>
      <span class="tnum font-mono font-semibold">{fmt(elapsed)}</span>
    </div>
    <progress class="progress progress-primary w-full max-w-md" value={knownCount} max={total}
    ></progress>

    <div class="flip h-52 w-full max-w-md" class:flipped={revealed}>
      <div class="flip-inner">
        <div class="flip-face card bg-base-200 shadow-xl">
          <div class="card-body items-center justify-center">
            <span class="tnum font-mono text-7xl font-bold tabular-nums">
              {current ?? ''}
            </span>
          </div>
        </div>
        <div class="flip-face flip-back card bg-primary text-primary-content shadow-xl">
          <div class="card-body items-center justify-center">
            <span class="font-display text-3xl font-extrabold text-balance">
              {current === null ? '' : numberWord(current)}
            </span>
          </div>
        </div>
      </div>
    </div>

    {#if !revealed}
      <button class="btn btn-primary btn-lg gap-2" onclick={listen}>🔊 Послушать и проверить</button
      >
    {:else}
      <div class="flex gap-3" in:fade={{ duration: 150 }}>
        <button class="btn btn-success btn-lg" onclick={know}>✅ Знаю</button>
        <button class="btn btn-outline btn-lg" onclick={() => advance(false)}>🔁 Ещё раз</button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .flip {
    perspective: 1200px;
  }
  .flip-inner {
    position: relative;
    height: 100%;
    width: 100%;
    transition: transform 0.5s;
    transform-style: preserve-3d;
  }
  .flip.flipped .flip-inner {
    transform: rotateY(180deg);
  }
  .flip-face {
    position: absolute;
    inset: 0;
    height: 100%;
    width: 100%;
    backface-visibility: hidden;
  }
  .flip-back {
    transform: rotateY(180deg);
  }
</style>
