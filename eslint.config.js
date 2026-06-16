import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import svelteConfig from './svelte.config.js';

// Flat config. Type-safety as a whole is owned by `svelte-check` (bun run check);
// ESLint here focuses on syntactic/idiomatic rules so it stays green across
// `.svelte` and `.svelte.ts` (runes) files without a fragile typed-lint project graph.
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'public'] },

  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,
  prettier,
  ...svelte.configs.prettier,

  {
    files: ['**/*.ts', '**/*.svelte', '**/*.svelte.ts'],
    rules: {
      // TypeScript / svelte-check own undefined-symbol checks; this avoids false
      // positives on runes ($state, $derived, …) and ambient browser globals.
      'no-undef': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
    },
  },

  {
    files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
    languageOptions: {
      parserOptions: {
        extraFileExtensions: ['.svelte'],
        parser: tseslint.parser,
        svelteConfig,
      },
      globals: { ...globals.browser },
    },
  },

  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: { ...globals.browser } },
  },

  {
    // Config files and build scripts run in Node.
    files: ['*.{js,ts}', 'scripts/**/*.{ts,mjs}'],
    languageOptions: { globals: { ...globals.node } },
  },
);
