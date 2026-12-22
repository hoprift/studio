import { defineConfig } from 'vite'
import { origins } from './origins.config.ts'

export default defineConfig({
    plugins: [origins()],
    server: { host: '127.0.0.1', port: 5194, strictPort: true },
})
