<script lang="ts">
  import { onDestroy } from 'svelte';
  import { scale } from 'svelte/transition';
  import confetti from 'canvas-confetti';

  import {
    PHONE_LENGTH,
    formatPhone,
    randomPhone,
    tokenize,
    type ReadStyle,
  } from '../lib/core/phone';
  import { audio, PACE_NORMAL_MS } from '../lib/core/audio';
  import { store } from '../lib/stores/state.svelte';

  type Status = 'idle' | 'typing' | 'right' | 'wrong';

  const GROUP_STARTS = [0, 2, 4, 6, 8] as const;
  const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

  let target = $state('');
  let answer = $state('');
  let status = $state<Status>('idle');
  let activeIndex = $state<number | null>(null);
  let playing = $state(false);
  let elapsed = $state(0);
  let finalMs = $state<number | null>(null);
  let startedAt = 0;

  let tokens = $derived(target ? tokenize(target, store.style) : []);
  let canType = $derived(status === 'typing');
  let canSubmit = $derived(canType && answer.length === PHONE_LENGTH);
  let remaining = $derived(PHONE_LENGTH - answer.length);
  let bestText = $derived(fmt(store.dictationBestMs));

  $effect(() => {
    void audio.preload(tokens.map((t) => t.clip));
  });

  $effect(() => {
    if (status !== 'typing') return;
    const id = setInterval(() => (elapsed = performance.now() - startedAt), 100);
    return () => clearInterval(id);
  });

  function fmt(ms: number | null): string {
    if (ms === null) return '—';
    return `${(ms / 1000).toFixed(1)} с`;
  }

  function startRound(): void {
    audio.stop();
    target = randomPhone({ hardBias: 0.45 });
    answer = '';
    status = 'typing';
    activeIndex = null;
    playing = false;
    elapsed = 0;
    finalMs = null;
    startedAt = performance.now();
    void playTarget();
  }

  async function playTarget(): Promise<void> {
    if (!target) return;
    if (playing) {
      stopPlayback();
      return;
    }

    playing = true;
    await audio.playSequence(
      tokens.map((t) => t.clip),
      { gapMs: PACE_NORMAL_MS, onClipStart: (i) => (activeIndex = i) },
    );
    playing = false;
    activeIndex = null;
  }

  function setStyle(style: ReadStyle): void {
    store.style = style;
  }

  function pressDigit(digit: string): void {
    if (!canType || answer.length >= PHONE_LENGTH) return;
    answer += digit;
  }

  function backspace(): void {
    if (!canType) return;
    answer = answer.slice(0, -1);
  }

  function clearAnswer(): void {
    if (!canType) return;
    answer = '';
  }

  function submit(): void {
    if (!canSubmit) return;
    stopPlayback();
    if (answer === target) {
      finalMs = performance.now() - startedAt;
      elapsed = finalMs;
      status = 'right';
      store.recordDictationTime(finalMs);
      audio.cue('correct');
      celebrate();
    } else {
      elapsed = performance.now() - startedAt;
      status = 'wrong';
      audio.cue('wrong');
    }
  }

  function stopPlayback(): void {
    audio.stop();
    playing = false;
    activeIndex = null;
  }

  function celebrate(): void {
    try {
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.65 },
        disableForReducedMotion: true,
      });
    } catch {
      // confetti is non-essential
    }
  }

  function tokenIndexForDigit(index: number): number {
    return store.style === 'pairs' ? Math.floor(index / 2) : index;
  }

  function slotClass(index: number): string {
    const base =
      'tnum flex size-8 items-center justify-center rounded-field border font-mono text-lg font-bold tabular-nums transition-colors sm:size-10 sm:text-2xl';

    if (status === 'right') return `${base} border-success bg-success/15 text-success`;

    if (status === 'wrong') {
      const ok = answer[index] === target[index];
      return ok
        ? `${base} border-success bg-success/10`
        : `${base} border-error bg-error/15 text-error`;
    }

    const active = activeIndex === tokenIndexForDigit(index);
    if (active) return `${base} border-primary bg-primary/15 text-base-content shadow-md`;

    return `${base} border-base-300 bg-base-100 text-base-content`;
  }

  function keyLabel(index: number): string {
    return answer[index] ?? '•';
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (!canType) return;
    if (/^\d$/.test(event.key)) {
      event.preventDefault();
      pressDigit(event.key);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      backspace();
    } else if (event.key === 'Enter' && canSubmit) {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      clearAnswer();
    }
  }

  onDestroy(() => audio.stop());
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex flex-col items-center gap-6 text-center">
  {#if status === 'idle'}
    <section class="card bg-base-200 w-full max-w-md shadow-xl">
      <div class="card-body items-center gap-5 py-10">
        <span class="text-5xl">☎️</span>
        <h2 class="font-display text-2xl font-extrabold">Диктант номера</h2>
        <p class="text-base-content/70 text-sm">
          Услышь случайный французский номер и набери его экранной клавиатурой.
        </p>

        <div class="join">
          <button
            class="btn join-item btn-sm"
            class:btn-active={store.style === 'pairs'}
            onclick={() => setStyle('pairs')}
          >
            Парами
          </button>
          <button
            class="btn join-item btn-sm"
            class:btn-active={store.style === 'digits'}
            onclick={() => setStyle('digits')}
          >
            По цифрам
          </button>
        </div>

        <p class="text-base-content/50 text-xs">Лучшее время: <b>{bestText}</b></p>

        <button class="btn btn-primary btn-lg" onclick={startRound}>Начать диктант →</button>
      </div>
    </section>
  {:else}
    <div class="flex w-full max-w-md items-center justify-between text-sm">
      <span class="text-base-content/70">Лучшее: <b>{bestText}</b></span>
      <span class="tnum font-mono font-semibold">{fmt(finalMs ?? elapsed)}</span>
    </div>

    <section class="card bg-base-200 w-full max-w-md shadow-xl">
      <div class="card-body items-center gap-5 py-7">
        <div class="flex flex-wrap items-center justify-center gap-2">
          <button class="btn btn-primary gap-2" onclick={() => void playTarget()}>
            {playing ? '⏹ Стоп' : '🔊 Слушать'}
          </button>

          <div class="join">
            <button
              class="btn join-item btn-sm"
              class:btn-active={store.style === 'pairs'}
              onclick={() => setStyle('pairs')}
            >
              Парами
            </button>
            <button
              class="btn join-item btn-sm"
              class:btn-active={store.style === 'digits'}
              onclick={() => setStyle('digits')}
            >
              По цифрам
            </button>
          </div>
        </div>

        <div class="flex flex-wrap justify-center gap-x-1 gap-y-2" aria-label="Введённый номер">
          {#each GROUP_STARTS as start (start)}
            <div class="flex gap-1">
              <div class={slotClass(start)}>{keyLabel(start)}</div>
              <div class={slotClass(start + 1)}>{keyLabel(start + 1)}</div>
            </div>
          {/each}
        </div>

        {#if status === 'typing'}
          <p class="text-base-content/50 text-xs">
            {remaining === 0 ? 'Готово к проверке' : `Осталось цифр: ${remaining}`}
          </p>
        {:else if status === 'right'}
          <p
            in:scale={{ duration: 180, start: 0.9 }}
            class="font-display text-success text-lg font-semibold"
          >
            Верно за {fmt(finalMs)}
          </p>
        {:else}
          <p
            in:scale={{ duration: 180, start: 0.9 }}
            class="font-display text-error text-lg font-semibold"
          >
            Правильно: <span class="tnum font-mono">{formatPhone(target)}</span>
          </p>
        {/if}

        <div class="grid w-full max-w-xs grid-cols-3 gap-2">
          {#each DIGITS as digit (digit)}
            <button
              class="btn tnum h-14 font-mono text-xl font-bold"
              disabled={!canType || answer.length >= PHONE_LENGTH}
              onclick={() => pressDigit(digit)}
            >
              {digit}
            </button>
          {/each}
          <button
            class="btn h-14 text-xl"
            aria-label="Стереть последнюю цифру"
            title="Стереть последнюю цифру"
            disabled={!canType || answer.length === 0}
            onclick={backspace}
          >
            ⌫
          </button>
          <button
            class="btn tnum h-14 font-mono text-xl font-bold"
            disabled={!canType || answer.length >= PHONE_LENGTH}
            onclick={() => pressDigit('0')}
          >
            0
          </button>
          <button
            class="btn h-14 text-xl"
            aria-label="Очистить ввод"
            title="Очистить ввод"
            disabled={!canType || answer.length === 0}
            onclick={clearAnswer}
          >
            ×
          </button>
        </div>

        {#if status === 'typing'}
          <button
            class="btn btn-primary btn-lg w-full max-w-xs"
            disabled={!canSubmit}
            onclick={submit}
          >
            Проверить
          </button>
        {:else}
          <div class="flex flex-wrap justify-center gap-2">
            <button class="btn btn-primary" onclick={startRound}>Новый номер →</button>
            <button class="btn btn-ghost" onclick={() => void playTarget()}
              >🔊 Послушать ответ</button
            >
          </div>
        {/if}
      </div>
    </section>
  {/if}
</div>
