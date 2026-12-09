import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
    // Vitest 5 zeigt ohne TTY nur noch die Zusammenfassung; 'default' listet jede Testdatei wie bisher
    reporters: ['default'],
    include: ['src/__tests__/**/*.test.{js,jsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/__tests__/**', 'src/test/**', 'src/main.jsx'],
      reporter: ['text', 'html'],
    },
  },
})
