import {defineConfig} from 'vite'

export default defineConfig({
    root:'player',
    cacheDir:'../node_modules/.vite-player',
    server:{host:'localhost',port:5195,strictPort:true,fs:{allow:['..']}},
    build:{outDir:'../dist-player',emptyOutDir:true},
})
