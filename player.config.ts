import {defineConfig} from 'vite'
import {origins} from './origins.config.ts'

export default defineConfig({
    plugins:[origins()],
    root:'player',
    cacheDir:'../node_modules/.vite-player',
    server:{host:'localhost',port:5195,strictPort:true,fs:{allow:['..']}},
    build:{outDir:'../dist-player',emptyOutDir:true},
})
