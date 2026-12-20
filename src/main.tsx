import { createRoot } from 'react-dom/client'
import './styles/global.css'
import { App } from './App'

if (import.meta.env.DEV && ['/','/games'].includes(location.pathname)) {
    if (new URLSearchParams(location.search).has('local')) sessionStorage.setItem('studio.offline','1')
    else sessionStorage.removeItem('studio.offline')
}
if (import.meta.env.PROD && location.hostname.endsWith('.vercel.app')) {
    location.replace('https://studio.hoprift.ahsmus.com'+location.pathname+location.search+location.hash)
} else {
    createRoot(document.getElementById('root')!).render(<App/>)
}
