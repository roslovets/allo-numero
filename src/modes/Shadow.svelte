<script lang="ts">
  import { onDestroy } from 'svelte';

  import { tokenize } from '../lib/core/phone';
  import { audio, PACE_NORMAL_MS, PACE_SLOW_MS } from '../lib/core/audio';
  import { store } from '../lib/stores/state.svelte';
  import NumberDisplay from '../lib/components/NumberDisplay.svelte';

  let activeIndex = $state<number | null>(null);
  let playing = $state(false);
  let loop = $state(false);
  let playCount = $state(0);

  let tokens = $derived(tokenize(store.phone, store.style));

  $effect(() => {
    void audio.preload(tokens.map((t) => t.clip));
  });

  const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

  async function playOnce(gapMs: number): Promise<void> {
    await audio.playSequence(
      tokens.map((t) => t.clip),
      { gapMs, onClipStart: (i) => (activeIndex = i) },
    );
  }

  function stop(): void {
    audio.stop();
    playing = false;
    activeIndex = null;
  }

  async function start(): Promise<void> {
    if (playing) {
      stop();
      return;
    }
    // Like Google Translate: every second consecutive press plays slower.
    const slow = playCount % 2 === 1;
    playCount += 1;
    const gapMs = slow ? PACE_SLOW_MS : PACE_NORMAL_MS;
    playing = true;
    do {
      await playOnce(gapMs);
      if (!playing) break;
      if (loop) await delay(1000);
    } while (loop && playing);
    if (!loop) {
      playing = false;
      activeIndex = null;
    }
  }

  onDestroy(() => audio.stop());
</script>

<div class="flex flex-col items-center gap-8 text-center">
  <p class="text-base-content/70 max-w-sm">
    Нажми <b>Слушать</b>, поймай ритм и <b>повтори вслух</b> вслед за диктором. Включи повтор и проговаривай,
    пока не ляжет на язык.
  </p>

  <section class="card bg-base-200 w-full max-w-xl shadow-xl">
    <div class="card-body items-center gap-7 py-10">
      <NumberDisplay {tokens} {activeIndex} />

      <button class="btn btn-primary btn-lg gap-2" onclick={start}>
        {playing ? '⏹ Стоп' : '▶ Слушать'}
      </button>
    </div>
  </section>

  <div class="flex flex-wrap items-center justify-center gap-2">
    <div class="join">
      <button
        class="btn join-item btn-sm"
        class:btn-active={store.style === 'pairs'}
        onclick={() => (store.style = 'pairs')}
      >
        Парами
      </button>
      <button
        class="btn join-item btn-sm"
        class:btn-active={store.style === 'digits'}
        onclick={() => (store.style = 'digits')}
      >
        По цифрам
      </button>
    </div>

    <button
      class="btn btn-sm gap-1"
      class:btn-active={loop}
      class:btn-ghost={!loop}
      onclick={() => (loop = !loop)}
    >
      🔁 Повтор
    </button>
  </div>

  <p class="text-base-content/45 text-xs">🐢 Нажми «Слушать» ещё раз — повторит медленнее</p>
</div>
