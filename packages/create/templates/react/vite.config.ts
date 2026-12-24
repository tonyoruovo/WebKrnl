import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { defineConfig as defineTestConfig, mergeConfig } from 'vitest/config';

import { mockApi } from './mock-api.ts';

export default mergeConfig(
  defineConfig({
    plugins: [react(), mockApi()],
    // Vite may serve files of a local WebKrnl checkout (--local).
    server: { fs: { allow: ['.' /* {{localAllow}} */] } },
    // One copy of React, also when a linked package of a local checkout has its own.
    resolve: { dedupe: ['react', 'react-dom', 'react-router'] },
    build: { target: 'es2022' },
    worker: { format: 'es' },
  }),
  defineTestConfig({ test: { include: ['tests/**/*.test.ts'] } }),
);
