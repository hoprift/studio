import { defineConfig } from 'vite'

export default defineConfig({
    base: '/studio/',
    server: {
        host: '127.0.0.1', port: 5194, strictPort: true,
        proxy: {
            '/api/auth': 'http://127.0.0.1:5190',
            '/api/': 'http://127.0.0.1:5191',
        },
    },
})
