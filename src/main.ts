import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import './app.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { setupPwa } from './lib/pwa';

const app = mount(App, { target: document.getElementById('app')! });
void setupPwa();

export default app;
