<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { scale } from 'svelte/transition';
  import confetti from 'canvas-confetti';

  import {
    pairWord,
    randomPair,
    randomHardPair,
    buildQuizOptions,
    toPairs,
  } from '../lib/core/phone';
  import { audio } from '../lib/core/audio';
  import { store } from '../lib/stores/state.svelte';

  type Status = 'idle' | 'right' | 'wrong';

  let ownPairs = $derived(toPairs(store.phone));

  let target = $state(0);
  let options = $state<number[]>([]);
  let chosen = $state<number | null>(null);
  let status = $state<Status>('idle');
  let score = $state(0);
  let streak = $state(0);

  const pad2 = (n: number): string => String(n).padStart(2, '0');

  function pickTarget(): number {
    // Half from your own number, half random (biased toward the tricky 70–99 zone).
    if (ownPairs.length && Math.random() < 0.5) {
      return ownPairs[Math.floor(Math.random() * ownPairs.length)];
    }
    return Math.random() < 0.55 ? randomHardPair() : randomPair();
  }

  async function playTarget(): Promise<void> {
    await audio.playClip(`p${pad2(target)}`);
  }

  function nextRound(): void {
    target = pickTarget();
    options = buildQuizOptions(target);
    chosen = null;
    status = 'idle';
    void playTarget();
  }

  function celebrate(): void {
    try {
      confetti({
        particleCount: 70,
        spread: 72,
        origin: { y: 0.7 },
        disableForReducedMotion: true,
      });
    } catch {
      // confetti is non-essential
    }
  }

  function choose(value: number): void {
    if (status === 'right') return;
    chosen = value;
    if (value === target) {
      status = 'right';
      score += 1;
      streak += 1;
      store.recordQuizStreak(streak);
      audio.cue('correct');
      celebrate();
      setTimeout(nextRound, 1200);
    } else {
      status = 'wrong';
      streak = 0;
      audio.cue('wrong');
    }
  }

  function optionClass(value: number): string {
    if (status === 'idle') return 'btn-outline';
    if (value === target) return 'btn-success';
    if (value === chosen) return 'btn-error';
    return 'btn-outline opacity-50';
  }

  onMount(nextRound);
  onDestroy(() => audio.stop());
</script>

<div class="flex flex-col items-center gap-7 text-center">
  <div class="flex items-center gap-6">
    <div class="text-base-content/70 text-sm">
      Счёт<br /><span class="text-base-content font-display text-2xl font-extrabold">{score}</span>
    </div>
    <div class="text-base-content/70 text-sm">
      Серия<br />
      {#key streak}
        <span
          in:scale={{ duration: 220, start: 1.4 }}
          class="font-display text-2xl font-extrabold"
          class:text-accent={streak > 0}
        >
          {streak === 0 ? '—' : `🔥${streak}`}
        </span>
      {/key}
    </div>
    <div class="text-base-content/70 text-sm">
      Рекорд<br /><span class="font-display text-2xl font-extrabold">{store.quizBest}</span>
    </div>
  </div>

  <p class="text-base-content/70 max-w-sm">Какое число произнесли? Слушай и выбирай.</p>

  <section class="card bg-base-200 w-full max-w-md shadow-xl">
    <div class="card-body items-center gap-5 py-9">
      <button
        class="btn btn-circle btn-primary btn-lg text-2xl"
        aria-label="Повторить"
        onclick={() => void playTarget()}
      >
        🔊
      </button>

      <div class="grid w-full grid-cols-2 gap-3">
        {#each options as opt (opt)}
          <button
            class="btn tnum h-16 font-mono text-2xl font-bold tabular-nums {optionClass(opt)}"
            disabled={status === 'right'}
            onclick={() => choose(opt)}
          >
            {pad2(opt)}
          </button>
        {/each}
      </div>

      {#if status !== 'idle'}
        <p
          in:scale={{ duration: 180, start: 0.9 }}
          class="font-display text-lg font-semibold"
          class:text-success={status === 'right'}
          class:text-error={status === 'wrong'}
        >
          {pad2(target)} — «{pairWord(target)}»
        </p>
      {/if}

      {#if status === 'wrong'}
        <button class="btn btn-sm btn-ghost" onclick={nextRound}>Дальше →</button>
      {/if}
    </div>
  </section>
</div>
