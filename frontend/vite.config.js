import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Allure-Ergebnisse nur auf Wunsch: npm run test:report setzt ALLURE_RESULTS_DIR
const allureDir = process.env.ALLURE_RESULTS_DIR

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js', ...(allureDir ? ['allure-vitest/setup'] : [])],
    css: false,
    // Vitest 5 zeigt ohne TTY nur noch die Zusammenfassung; 'default' listet jede Testdatei wie bisher
    reporters: allureDir
      ? ['default', ['allure-vitest/reporter', { resultsDir: allureDir }]]
      : ['default'],
    include: ['src/__tests__/**/*.test.{js,jsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/__tests__/**', 'src/test/**', 'src/main.jsx'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
})
