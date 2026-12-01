import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    // The pre-commit hook runs the web and API suites at the same time; heavier page tests can
    // pass 5 s on a busy machine, so give each test more room before calling it a failure.
    testTimeout: 20_000,
    server: {
      deps: {
        inline: ['react-player'],
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'react-player': path.resolve(__dirname, './src/test/mocks/react-player.tsx'),
    },
  },
});
