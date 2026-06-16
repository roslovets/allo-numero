import { mount } from 'svelte';

// Self-hosted fonts (bundled) so the app needs no network for typography — works offline.
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/jetbrains-mono';

import App from './App.svelte';
import './app.css';

const target = document.getElementById('app');
if (!target) throw new Error('Не найден контейнер #app');

const app = mount(App, { target });

export default app;
