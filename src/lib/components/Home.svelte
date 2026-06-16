<script lang="ts">
  import { onDestroy } from 'svelte';

  import { tokenize } from '../core/phone';
  import { audio, PACE_NORMAL_MS, PACE_SLOW_MS } from '../core/audio';
  import { store, type View } from '../stores/state.svelte';
  import NumberDisplay from './NumberDisplay.svelte';

  let activeIndex = $state<number | null>(null);
  let playing = $state(false);
  let playCount = $state(0);

  let tokens = $derived(tokenize(store.phone, store.style));

  // Warm the cache for snappy first playback whenever the style changes.
  $effect(() => {
    void audio.preload(tokens.map((t) => t.clip));
  });

  async function play() {
    if (playing) {
      audio.stop();
      playing = false;
      activeIndex = null;
      return;
    }
    // Like Google Translate: every second consecutive press plays slower.
    const slow = playCount % 2 === 1;
    playCount += 1;
    playing = true;
    await audio.playSequence(
      tokens.map((t) => t.clip),
      { gapMs: slow ? PACE_SLOW_MS : PACE_NORMAL_MS, onClipStart: (i) => (activeIndex = i) },
    );
    playing = false;
    activeIndex = null;
  }

  onDestroy(() => audio.stop());

  interface Tile {
    view: View;
    emoji: string;
    title: string;
    desc: string;
  }

  const tiles: Tile[] = [
    {
      view: 'shadow',
      emoji: '🎧',
      title: 'Слушай и повторяй',
      desc: 'Эталон в наушники — повторяй вслух',
    },
    {
      view: 'coach',
      emoji: '🧩',
      title: 'Тренер с подсказками',
      desc: 'Тапни пару — услышишь и увидишь словами',
    },
    {
      view: 'quiz',
      emoji: '🎯',
      title: 'Викторина на слух',
      desc: 'Угадай цифры на слух, набирай серии',
    },
    {
      view: 'sprint',
      emoji: '🔢',
      title: 'Тренажёр чисел',
      desc: 'Карточки на время: цифры, 0–99 и коварные 70–99',
    },
  ];

  function fmtSprint(ms: number | null): string {
    if (ms === null) return '—';
    return `${(ms / 1000).toFixed(1)} с`;
  }
</script>

<div class="mx-auto flex w-full max-w-2xl flex-col gap-7">
  <div class="space-y-3 pt-2 text-center sm:pt-6">
    <p class="font-display text-secondary text-xs font-bold tracking-[0.2em] uppercase">
      «&nbsp;C'est quoi ton numéro&nbsp;?&nbsp;»
    </p>
    <h1 class="font-display text-3xl leading-tight font-extrabold text-balance sm:text-4xl">
      Произноси свой номер не задумываясь
    </h1>
    <p class="text-base-content/70 pt-1 text-sm">
      Конец ступору на <i>soixante-quinze</i>.
    </p>
  </div>

  <section class="card bg-base-200 relative shadow-xl">
    <button
      class="btn btn-ghost btn-sm text-base-content/60 hover:text-base-content absolute top-3 right-3 gap-1"
      aria-label="Изменить номер"
      onclick={() => store.go('setup')}
    >
      ✏️ <span class="hidden sm:inline">Изменить</span>
    </button>
    <div class="card-body items-center gap-5 text-center">
      <p class="font-display text-xs font-bold tracking-[0.25em] text-secondary uppercase">
        Votre numéro
      </p>

      <NumberDisplay {tokens} {activeIndex} />

      <div class="flex flex-wrap items-center justify-center gap-2">
        <button class="btn btn-primary gap-2" onclick={play}>
          {playing ? '⏹ Стоп' : '▶ Послушать'}
        </button>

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
      </div>

      <p class="text-base-content/45 text-xs">🐢 Нажми «Послушать» ещё раз — повторит медленнее</p>
    </div>
  </section>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    {#each tiles as tile (tile.view)}
      <button
        class="card bg-base-100 border-base-300 hover:border-primary group border text-left transition-colors"
        onclick={() => store.go(tile.view)}
      >
        <div class="card-body gap-1">
          <div class="flex items-center gap-3">
            <span class="text-3xl">{tile.emoji}</span>
            <h3 class="card-title font-display group-hover:text-primary text-lg transition-colors">
              {tile.title}
            </h3>
          </div>
          <p class="text-base-content/70 text-sm">{tile.desc}</p>
        </div>
      </button>
    {/each}
  </div>

  <div class="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-1 text-sm">
    <span class="text-base-content/70">🏆 Лучшая серия: <b>{store.quizBest}</b></span>
    <span class="text-base-content/70">⚡ Спринт: <b>{fmtSprint(store.sprintBestMs)}</b></span>
  </div>
</div>
