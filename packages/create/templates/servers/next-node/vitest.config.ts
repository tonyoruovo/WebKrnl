import { defineConfig } from 'vitest/config';

// The config of the server. Without it, Vitest uses the config of the app in the folder above.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 } });
