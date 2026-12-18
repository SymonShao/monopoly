import { defineConfig } from 'vite'

// The same production build runs at / or behind a path-stripping proxy.
export default defineConfig({ base: './' })
