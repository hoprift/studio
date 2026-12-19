import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFile } from 'node:fs/promises'

const vite = await createServer({server:{middlewareMode:true,hmr:false}})
let browser
try {
    const {Cover} = await vite.ssrLoadModule('/src/components/Cover.tsx')
    const art = renderToStaticMarkup(createElement(Cover,{theme:'Sunset',mode:'collect'}))
    const icon = await readFile('public/icon.svg','utf8')
    const font = await readFile('node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2')
    browser = await chromium.launch(process.env.BRAVE_PATH ? {executablePath:process.env.BRAVE_PATH} : {channel:'msedge'})
    const page = await browser.newPage({viewport:{width:1200,height:630}})
    await page.setContent(`<!doctype html><style>
        @font-face {font-family:Archivo;src:url(data:font/woff2;base64,${font.toString('base64')})}
        body {background:radial-gradient(#926ae8 2px, transparent 2.5px) 0 0/24px 24px,#af8dff;
            color:#161519;font:90px/.97 Archivo;letter-spacing:-.08em;margin:0}
        main {position:absolute;left:64px;top:158px}
        main svg {width:106px;display:block;margin-bottom:12px}
        b {display:block;font:116px/1 Archivo;letter-spacing:-.09em}
        section {position:absolute;width:570px;height:370px;right:60px;top:118px;background:#fffaf0;
            border:6px solid;border-radius:32px;overflow:hidden;transform:rotate(5deg);box-shadow:12px 14px}
        article {height:316px;overflow:hidden;border-top:6px solid}
        article svg {width:100%;height:100%;object-fit:cover;transform:scale(1.13)}
        i {display:inline-block;width:16px;height:16px;border:4px solid;border-radius:50%;background:#ffdc39}
        nav {height:52px;display:flex;align-items:center;gap:8px;padding-left:22px}
        i+i {background:#ff8aa3} i:last-child {background:#8ff2c7}
        aside {position:absolute;left:410px;top:105px;transform:rotate(-12deg);font:98px Archivo;color:#ffdc39;-webkit-text-stroke:5px #161519}
    </style><main>${icon}hoprift<b>Studio</b></main><aside>✦</aside>
    <section><nav><i></i><i></i><i></i></nav><article>${art}</article></section>`)
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:'public/og.png'})
} finally {
    await browser?.close()
    await vite.close()
}
