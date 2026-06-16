<script lang="ts">
  import type { SpokenToken } from '../core/phone';

  interface Props {
    tokens: SpokenToken[];
    /** Index of the token currently being spoken (highlighted), or null. */
    activeIndex?: number | null;
    /** When true, tokens are buttons and fire onTokenClick. */
    clickable?: boolean;
    onTokenClick?: (index: number) => void;
    /** Gently highlight the tricky 70–99 pairs (off by default — only where explained). */
    markHard?: boolean;
  }

  let {
    tokens,
    activeIndex = null,
    clickable = false,
    onTokenClick,
    markHard = false,
  }: Props = $props();

  // Always one line, and the SAME font size in both styles: the size is tuned to
  // fit the widest case (10 digits), so 5 pairs simply sit roomier at that size.
  // Transforms (scale) don't reflow, so the active-pill zoom never wraps the row.
  const rowClass = 'gap-x-1 sm:gap-x-2 text-[clamp(1rem,7vw,2.5rem)]';

  function chipClasses(index: number, hard: boolean): string {
    const base = `tnum rounded-field px-1.5 py-0.5 font-mono font-bold tabular-nums transition-all duration-200`;
    if (activeIndex === index) {
      return `${base} bg-primary text-primary-content scale-110 shadow-lg`;
    }
    const hardCls = markHard && hard ? 'bg-secondary/15' : '';
    const hoverCls = clickable ? 'hover:bg-base-300' : '';
    return `${base} text-base-content ${hardCls} ${hoverCls}`;
  }
</script>

<div class="flex flex-nowrap items-center justify-center {rowClass}">
  {#each tokens as token, i (i)}
    {#if clickable}
      <button
        type="button"
        onclick={() => onTokenClick?.(i)}
        class={chipClasses(i, token.hard)}
        aria-label={token.words}
      >
        {token.text}
      </button>
    {:else}
      <div class={chipClasses(i, token.hard)}>
        {token.text}
      </div>
    {/if}
  {/each}
</div>
