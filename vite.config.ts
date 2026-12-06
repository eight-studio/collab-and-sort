/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 프로젝트 페이지(/collab-and-sort/)에서 열리도록 base 지정
export default defineConfig({
  base: '/collab-and-sort/',
  plugins: [react()],
  test: {
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
    passWithNoTests: true,
  },
});
