import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const API = `http://localhost:${process.env.PORT || 3001}`;

export default defineConfig({
  root: 'web',
  plugins: [
    // only the web UI is React; engine/ and workspace/custom/ are Motion Canvas (their JSX pragma picks its runtime)
    react({ exclude: [/\/engine\//, /\/workspace\/custom\//, /node_modules/] }),
    {
      // big uploads go through this proxy: lift Node's default 5-minute request timeout
      name: 'no-request-timeout',
      configureServer(server) {
        if (server.httpServer && 'requestTimeout' in server.httpServer) (server.httpServer as import('node:http').Server).requestTimeout = 0;
      },
    },
  ],
  resolve: { alias: { '@custom': path.resolve(__dirname, 'workspace/custom'), '@engine': path.resolve(__dirname, 'engine') } },
  server: {
    host: true,
    allowedHosts: true, // allow access via any hostname (LAN name, Tailscale MagicDNS, reverse proxy)
    port: Number(process.env.WEB_PORT || 5180),
    fs: { allow: [path.resolve(__dirname)] },
    watch: { ignored: ['**/library/**', '**/models/**', '**/.venv-tts/**', '**/.venv/**', '**/workspace/media/**', '**/workspace/exports/**', '**/workspace/.cache/**', '**/workspace/project.json', '**/workspace/projects/**', '**/workspace/templates/**', '**/workspace/lemo-opuscar/**'] },
    proxy: {
      '/api': { target: API, xfwd: true, timeout: 0, proxyTimeout: 0 },
      '/media': { target: API, xfwd: true },
      '/exports': { target: API, xfwd: true },
      '/cache': { target: API, xfwd: true },
      '/templates': { target: API, xfwd: true }, // user templates cloned from reference videos (frames, sheets, posters)
      '/library': { target: API, xfwd: true },
      '/mcp': { target: API, xfwd: true, timeout: 0, proxyTimeout: 0 }, // MCP for Claude (docs/MCP.md)
      '/ws': { target: API.replace('http', 'ws'), ws: true, xfwd: true },
    },
  },
  build: { outDir: '../dist', emptyOutDir: true },
});
