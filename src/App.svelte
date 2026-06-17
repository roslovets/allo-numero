<script lang="ts">
  import { store, type View } from './lib/stores/state.svelte';
  import Setup from './lib/components/Setup.svelte';
  import Home from './lib/components/Home.svelte';
  import Coach from './modes/Coach.svelte';
  import Quiz from './modes/Quiz.svelte';
  import Dictation from './modes/Dictation.svelte';
  import Sprint from './modes/Sprint.svelte';

  const LIGHT = 'tricolore';
  const DARK = 'tricolore-dark';
  const THEME_KEY = 'allo-numero:theme';
  // Update if the repo owner/name differs.
  const REPO_URL = 'https://github.com/roslovets/allo-numero';

  function initialTheme(): string {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === LIGHT || saved === DARK) return saved;
    } catch {
      // ignore
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? DARK : LIGHT;
  }

  let theme = $state(initialTheme());

  $effect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  });

  function toggleTheme() {
    theme = theme === DARK ? LIGHT : DARK;
  }

  const titles: Record<View, string> = {
    setup: '',
    home: '',
    coach: 'Тренер с подсказками',
    quiz: 'Викторина на слух',
    dictation: 'Диктант номера',
    sprint: 'Тренажёр чисел',
  };

  let inMode = $derived(store.view !== 'home' && store.view !== 'setup');
</script>

<div class="flex min-h-dvh flex-col">
  <header class="border-base-300/60 sticky top-0 z-10 border-b backdrop-blur">
    <div class="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-3">
      <div class="flex items-center gap-2">
        {#if inMode}
          <button
            class="btn btn-ghost btn-sm btn-circle"
            aria-label="Назад"
            onclick={() => store.back('home')}>←</button
          >
        {/if}
        <button
          class="font-display flex items-baseline gap-1.5 text-lg font-extrabold"
          onclick={() => store.go(store.hasPhone ? 'home' : 'setup', { replace: true })}
        >
          <span class="text-accent">Allô</span><span>Numéro</span>
          <span class="text-base-content/40 text-base">🇫🇷</span>
        </button>
      </div>

      <div class="flex items-center gap-2">
        {#if inMode}
          <span class="font-display text-base-content/60 hidden text-sm font-semibold sm:inline">
            {titles[store.view]}
          </span>
        {/if}
        <button
          class="btn btn-ghost btn-sm btn-circle"
          aria-label="Сменить тему"
          onclick={toggleTheme}
        >
          {theme === DARK ? '☀️' : '🌙'}
        </button>
      </div>
    </div>
  </header>

  <main class="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8 sm:py-12">
    {#if store.view === 'setup'}
      <Setup />
    {:else if store.view === 'home'}
      <Home />
    {:else if store.view === 'coach'}
      <Coach />
    {:else if store.view === 'quiz'}
      <Quiz />
    {:else if store.view === 'dictation'}
      <Dictation />
    {:else if store.view === 'sprint'}
      <Sprint />
    {/if}
  </main>

  <footer class="px-4 py-6 text-center">
    <a
      href={REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      class="text-base-content/45 hover:text-base-content inline-flex items-center gap-1.5 text-xs transition-colors"
    >
      <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
        <path
          d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z"
        />
      </svg>
      Исходный код на GitHub
    </a>
  </footer>
</div>
