import { defineConfig } from 'vitest/config'

// Opt-in evaluation of recorded transcripts (no network): npx vitest run --config vitest.eval.config.ts
export default defineConfig({ test: { include: ['eval/**/*.eval.ts'], environment: 'node' } })
