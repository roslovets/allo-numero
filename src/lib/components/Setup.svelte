<script lang="ts">
  import { onlyDigits, formatPhone, isValidPhone, randomPhone } from '../core/phone';
  import { store } from '../stores/state.svelte';

  let raw = $state('');

  /** Best-effort conversion of free input to the national 0XXXXXXXXX form. */
  function toNational(input: string): string {
    let d = onlyDigits(input);
    if (d.startsWith('0033')) d = '0' + d.slice(4);
    else if (d.startsWith('33') && !d.startsWith('330')) d = '0' + d.slice(2); // +33 …
    return d.slice(0, 10);
  }

  let digits = $derived(toNational(raw));
  let valid = $derived(isValidPhone(digits));
  let showError = $derived(raw.trim().length > 0 && digits.length >= 10 && !valid);

  function submit() {
    if (valid) store.savePhone(digits);
  }

  function tryRandom() {
    store.savePhone(randomPhone({ hardBias: 0.5 }));
  }
</script>

<div class="mx-auto flex w-full max-w-md flex-col items-center gap-7 text-center">
  <div class="space-y-2">
    <p class="font-display text-sm font-bold tracking-[0.25em] text-secondary uppercase">
      Bonjour&nbsp;!
    </p>
    <h2 class="font-display text-3xl font-extrabold text-balance sm:text-4xl">
      Перестань бояться вопроса «ton numéro&nbsp;?»
    </h2>
    <p class="text-base-content/70 text-sm text-pretty">
      Введи свой номер — и научимся говорить его так, чтобы во Франции тебя поняли с первого раза.
    </p>
  </div>

  <div class="card bg-base-200 w-full shadow-xl">
    <div class="card-body gap-5">
      <div class="tnum text-center font-mono text-3xl font-bold tabular-nums">
        {#if digits.length}
          {formatPhone(digits)}
        {:else}
          <span class="text-base-content/30">0X XX XX XX XX</span>
        {/if}
      </div>

      <label class="input input-lg flex w-full items-center gap-1" class:input-error={showError}>
        <input
          type="tel"
          inputmode="tel"
          autocomplete="tel"
          placeholder="Например, 06 24 71 88 96"
          bind:value={raw}
          onkeydown={(e) => e.key === 'Enter' && submit()}
          class="grow text-center text-lg"
          aria-label="Французский номер телефона"
        />
        <button
          type="button"
          class="btn btn-ghost btn-sm btn-circle -mr-2 text-lg"
          onclick={tryRandom}
          aria-label="Подставить случайный номер"
          title="Подставить случайный номер"
        >
          🎲
        </button>
      </label>

      {#if showError}
        <p class="text-error text-sm">
          Это не похоже на французский номер — нужно 10 цифр, начиная с 0.
        </p>
      {:else}
        <p class="text-base-content/45 text-xs">
          или ткни 🎲 — подставит случайный номер для пробы
        </p>
      {/if}

      <button class="btn btn-primary btn-lg w-full" disabled={!valid} onclick={submit}>
        Начать тренировку →
      </button>
    </div>
  </div>
</div>
