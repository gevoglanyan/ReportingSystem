import { defineConfig, loadEnv } from 'vite';
import appHandler from './api/app.js';

const localApi = {
  name: 'local-api',
  configureServer: s => { s.middlewares.use('/api/app', (req, res) => appHandler(req, res)); },
  configurePreviewServer: s => { s.middlewares.use('/api/app', (req, res) => appHandler(req, res)); },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  for (const k in env) process.env[k] ??= env[k];
  return { plugins: [localApi] };
});
