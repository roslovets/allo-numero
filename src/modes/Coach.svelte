<script lang="ts">
  import { onDestroy } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';

  import { tokenize, type ReadStyle } from '../lib/core/phone';
  import { audio } from '../lib/core/audio';
  import { store } from '../lib/stores/state.svelte';
  import NumberDisplay from '../lib/components/NumberDisplay.svelte';

  let revealed = new SvelteSet<number>();
  let activeIndex = $state<number | null>(null);

  let tokens = $derived(tokenize(store.phone, store.style));
  let hasHard = $derived(tokens.some((t) => t.hard));
  let allRevealed = $derived(revealed.size === tokens.length);
  let revealedList = $derived(tokens.map((t, i) => ({ t, i })).filter(({ i }) => revealed.has(i)));

  $effect(() => {
    void audio.preload(tokens.map((t) => t.clip));
  });

  function selectStyle(style: ReadStyle): void {
    store.style = style;
    revealed.clear();
    activeIndex = null;
  }

  async function tap(i: number): Promise<void> {
    revealed.add(i);
    activeIndex = i;
    await audio.playClip(tokens[i].clip);
    if (activeIndex === i) activeIndex = null;
  }

  function revealAll(): void {
    for (let i = 0; i < tokens.length; i++) revealed.add(i);
  }

  function hideAll(): void {
    revealed.clear();
  }

  onDestroy(() => audio.stop());
</script>

<div class="flex flex-col items-center gap-6 text-center">
  <p class="text-base-content/70 max-w-sm">
    Тапай по любой группе — услышишь её и увидишь, как она пишется словами. Сначала попробуй сказать
    сам, потом проверь себя.
  </p>

  <section class="card bg-base-200 w-full max-w-xl shadow-xl">
    <div class="card-body items-center gap-5 py-8">
      <NumberDisplay {tokens} {activeIndex} clickable onTokenClick={tap} markHard />

      <!-- Fixed-height area so revealing words never shifts the layout. -->
      <div class="flex min-h-20 w-full flex-wrap items-center justify-center gap-2">
        {#if revealedList.length === 0}
          <p class="text-base-content/40 text-sm">
            Нажми на группу, чтобы услышать и увидеть её словами.
          </p>
        {:else}
          {#each revealedList as { t, i } (i)}
            <span class="badge badge-lg border-base-300 bg-base-100 h-auto gap-1.5 py-1.5">
              <b class="tnum font-mono">{t.text}</b>
              <span class="font-display text-secondary font-semibold">{t.words}</span>
            </span>
          {/each}
        {/if}
      </div>

      {#if hasHard}
        <p class="text-base-content/60 text-xs">
          <span class="bg-secondary/15 rounded px-1.5 py-0.5 font-semibold">подсвеченные</span>
          пары 70–99 — самые коварные.
        </p>
      {/if}
    </div>
  </section>

  <div class="flex flex-wrap items-center justify-center gap-2">
    <div class="join">
      <button
        class="btn join-item btn-sm"
        class:btn-active={store.style === 'pairs'}
        onclick={() => selectStyle('pairs')}
      >
        Парами
      </button>
      <button
        class="btn join-item btn-sm"
        class:btn-active={store.style === 'digits'}
        onclick={() => selectStyle('digits')}
      >
        По цифрам
      </button>
    </div>

    {#if allRevealed}
      <button class="btn btn-sm btn-ghost" onclick={hideAll}>🙈 Скрыть слова</button>
    {:else}
      <button class="btn btn-sm btn-ghost" onclick={revealAll}>👁 Показать все слова</button>
    {/if}
  </div>
</div>
