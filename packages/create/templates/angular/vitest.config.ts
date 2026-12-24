import { defineConfig } from 'vitest/config';

// The generated tests boot the platform in Node, without Angular.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
