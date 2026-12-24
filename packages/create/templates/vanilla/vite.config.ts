import { defineConfig } from 'vite';
import { defineConfig as defineTestConfig, mergeConfig } from 'vitest/config';

import { devApi } from './dev-api.ts';

export default mergeConfig(
  defineConfig({
    plugins: [devApi()],
    // Vite may serve files of a local WebKrnl checkout (--local).
    server: { fs: { allow: ['.' /* {{localAllow}} */] } },
    build: { target: 'es2022' },
    worker: { format: 'es' },
  }),
  defineTestConfig({ test: { include: ['tests/**/*.test.ts'] } }),
);
