import { defineConfig } from 'vitest/config'
export default defineConfig({ resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } }, test: { testTimeout: 60000, hookTimeout: 60000 } })
