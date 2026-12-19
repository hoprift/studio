import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/dev.ts'
import './course.test.ts'
import { testServer, localBridge, switchback } from './server.test.ts'

const site=process.env.STUDIO_URL || (process.env.TEST_BUILD?'https://studio.hoprift.ahsmus.com/':'')
const server = site ? null : await serve()
let browser
try {
    browser = await chromium.launch(process.env.BRAVE_PATH ? {executablePath:process.env.BRAVE_PATH} : {channel:'msedge'})
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    const errors:Error[] = []
    page.on('pageerror', e => errors.push(e))
    if (process.env.TEST_BUILD) {
        // No network access, including on an unmatched production URL.
        await page.context().setOffline(true)
        await page.route('**/*',route=>route.abort())
        const {resolve,extname,sep} = await import('node:path')
        const {readFile} = await import('node:fs/promises')
        const types:Record<string,string> = {'.glb':'model/gltf-binary','.wasm':'application/wasm','.json':'application/json','.png':'image/png','.html':'text/html','.js':'application/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml'}
        await page.route('https://*.ahsmus.com/**',async route => {
            const url = new URL(route.request().url())
            if(!['studio.hoprift.ahsmus.com','preview.hoprift.ahsmus.com'].includes(url.hostname)) return route.abort()
            const root = url.hostname === 'studio.hoprift.ahsmus.com' ? 'dist' : 'dist-player'
            const path = resolve(root,url.pathname === '/' || url.pathname.startsWith('/project/') ? 'index.html' : url.pathname.slice(1))
            if (!path.startsWith(resolve(root) + sep) || !types[extname(path)])
                return route.abort()
            const headers=root==='dist-player'?Object.fromEntries(
                JSON.parse(await readFile('dist-player/vercel.json','utf8')).headers[0].headers.map(({key,value}:{key:string,value:string})=>[key,value])):{}
            await route.fulfill({body:await readFile(path),contentType:types[extname(path)],headers})
        })
    }
    const platform = site ? 'https://hoprift.ahsmus.com' : 'http://127.0.0.1:5189'
    let releaseBridge!: () => void
    const bridgeReady = new Promise<void>(resolve => { releaseBridge = resolve })
    await page.route(platform+'/account-bridge.html',async route=>{
        await bridgeReady
        await route.fulfill({contentType:'text/html',body:localBridge})
    })
    let code = ''
    await page.route('**/api/**', route => {
        assert.equal(new URL(route.request().url()).origin,platform)
        if (!code) return route.fulfill({status:401})
        if (route.request().url().endsWith('/token')) return route.fulfill({json:{token:'test'}})
        assert.equal(route.request().headers().authorization,'Bearer test')
        return route.fulfill({json:{code,name:'Alex',credits:1400,plan:'Creator'}})
    })
    await page.goto(site || 'http://127.0.0.1:5194/',{waitUntil:'domcontentloaded'})
    const skeleton = page.getByRole('status',{name:'Loading Studio'})
    await skeleton.waitFor()
    for (const width of [320,1280]) {
        await page.setViewportSize({width,height:800})
        await skeleton.locator('.prompt').waitFor()
        assert.equal(await skeleton.locator('.tile').count(),3)
        assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
    }
    releaseBridge()
    await page.getByText('Sign in on Hoprift',{exact:false}).waitFor()
    assert.equal(await skeleton.count(),0)
    code = 'user1'
    await page.reload()
    await page.locator('.balance').waitFor()
    const profile = page.getByRole('link',{name:'Alex',exact:true})
    await profile.locator('.player-avatar svg').waitFor()
    assert.equal(await profile.getAttribute('href'),platform + '/#profile')
    const fit = async () => {
        for (const width of [1280,768,390,320]) {
            await page.setViewportSize({width,height:800})
            if (await page.locator('.intro').count()) {
                const prompt = await page.locator('.intro .prompt').boundingBox()
                const projects = await page.locator('.library .row').boundingBox()
                assert(prompt && projects)
                assert.equal(prompt.x,projects.x)
                assert.equal(prompt.width,projects.width)
            }
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at '+width)
        }
    }
    const click = (name:string|RegExp) => page.getByRole('button',{name}).first().click()
    async function checkPromptFocus() {
        await page.locator('.prompt').click({position:{x:6,y:18}})
        assert(await page.locator('#idea').evaluate(input =>
            input === document.activeElement && getComputedStyle(input).outlineStyle === 'none' &&
            getComputedStyle(input.parentElement!).outlineStyle === 'solid'))
    }
    await fit()
    await checkPromptFocus()
    if (process.env.PREVIEW) {
        await page.setViewportSize({width:1200,height:800})
        await page.waitForTimeout(500)
        await page.screenshot({path:process.env.PREVIEW})
    }
    await page.getByText('Projects (0)').waitFor()
    const nav=page.locator('nav')
    assert.equal(await nav.getByText('New game').count(),1)
    assert.equal(await nav.getByText('Projects').count(),1)
    assert.equal(await nav.getByText(/My games|History|Chats|Back to projects/).count(),0)
    assert.equal(await page.locator('header').getByText(/Play/).count(),0)
    assert.equal(await page.getByText(/Try Switchback|Import local games/).count(),0)
    await page.locator('.balance').hover()
    await page.getByRole('tooltip').getByText('Creator').waitFor()
    await page.locator('input[type=file]').setInputFiles('public/pricing.png')
    await page.locator('.references img').waitFor()
    await page.locator('#idea').fill('Sterne im Wald sammeln')
    await click('Create game')
    await page.getByText(/Preview ready/).waitFor()
    assert.match(page.url(),/\/project\//)
    assert.equal(await nav.getByText(/^(New game|Projects|My games)$/).count(),0)
    assert.equal(await nav.locator('.mini').count(),0)
    for(const label of ['Back to projects','Chats','History']) assert.equal(await nav.getByText(label,{exact:true}).count(),1)
    await page.locator('#idea').fill('Make it harder in the ocean')
    await page.locator('#idea').press('Enter')
    const checkGame = (mode:string) => page.waitForFunction(mode => {
        const game = JSON.parse(localStorage['hoprift.studio.v1.user1'])[0]
        return game.theme === 'Ocean' && game.mode === mode && game.difficulty === 'Hard'
    },mode)
    await checkGame('collect')
    await page.reload()
    await page.getByRole('log').getByText(/Ocean · collect · Hard/).waitFor()
    await checkPromptFocus()
    for (const [width,height] of [[1920,1080],[1536,720],[1024,768]]) {
        await page.setViewportSize({width,height})
        await page.waitForTimeout(250)
        const panel = await page.locator('.panel').boundingBox()
        const preview = await page.locator('.play-preview').boundingBox()
        assert(panel && preview)
        assert(panel.x >= 56 && preview.x + preview.width >= width - 24)
        const header = await page.locator('header').boundingBox()
        assert(header)
        assert(panel.y === preview.y && panel.y - header.height <= 18)
        assert(panel.height === preview.height && Math.abs(panel.y + panel.height - height) < 24)
        assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight))
    }
    await page.setViewportSize({width:1366,height:850})
    await page.locator('header h1').waitFor()
    const splitter = page.getByRole('separator',{name:'Chat width'})
    const handle = await splitter.boundingBox()
    assert(handle)
    const panelWidth = async () => (await page.locator('.panel').boundingBox())!.width
    const initial = await panelWidth()
    await page.mouse.move(handle.x+10,handle.y+handle.height/2)
    await page.mouse.down()
    await page.mouse.move(handle.x+130,handle.y+handle.height/2)
    await page.mouse.up()
    assert.equal(await panelWidth(),initial+120)
    await splitter.press('ArrowLeft')
    assert.equal(await panelWidth(),initial+100)
    await splitter.dblclick()
    assert.equal(await panelWidth(),initial)
    if (process.env.SESSION_PREVIEW) {
        await page.waitForTimeout(500)
        await page.screenshot({path:process.env.SESSION_PREVIEW,fullPage:true})
    }
    assert.equal(await page.locator('.preview-controls button').count(),2)
    assert.equal(await page.locator('.preview-stats, .conversation small').count(),0)
    await click('Enter fullscreen')
    await click('Exit fullscreen')
    await page.locator('#idea').fill('Ocean '.repeat(300))
    await page.locator('#idea').press('Enter')
    await page.getByRole('log').getByText(/Already set/).waitFor()
    assert(await page.getByRole('log').evaluate(log =>
        log.scrollHeight > log.clientHeight && log.scrollHeight - log.clientHeight - log.scrollTop < 2))
    assert(await page.locator('.prompt').evaluate(box => box.getBoundingClientRect().bottom < innerHeight))
    await click('Dodge spikes')
    await checkGame('dodge')
    await click('History')
    await click('Restore version 2')
    await checkGame('collect')
    await page.getByText('Restored from v2').waitFor()
    await fit()
    await click('Sterne im Wald')
    await page.reload()
    await page.locator('.reference').waitFor()
    await page.getByRole('log').getByText('Dodge spikes').waitFor()
    await checkGame('collect')
    await fit()
    await click('Settings')
    await page.getByLabel('Game title').fill('Orbit')
    await page.getByText('Forest',{exact:true}).click()
    await fit()
    await click('Save changes')
    await click('Play')
    await page.keyboard.press('ArrowLeft')
    await click('Restart preview')
    await page.getByRole('button',{name:'Play',exact:true}).waitFor()
    await fit()
    await click('Back to projects')
    await page.reload()
    await page.getByRole('heading',{name:'Orbit'}).waitFor()
    await page.locator('.balance').hover()
    assert.match(await page.locator('#usage').innerText(),/1\s+playtest\b/)
    await page.locator('article').getByRole('button',{name:'Play'}).click()
    await page.locator('.workspace[data-view=Play]').waitFor()
    assert.equal((await page.locator('.play-preview').boundingBox())!.width,(await page.locator('.workspace').boundingBox())!.width)
    await click('Back to projects')
    await click('Edit')
    await page.getByRole('log').waitFor()
    const url = page.url()
    await click('New chat')
    await page.locator('#idea').fill('Make it easy')
    await page.locator('#idea').press('Enter')
    await page.getByRole('log').getByText('Make it easy').waitFor()
    await click('Sterne im Wald')
    assert.equal(page.url(),url)
    assert.equal(await page.getByRole('log').getByText('Make it easy').count(),0)
    await click('Settings')
    await page.getByLabel('Game title').fill('Orbit II')
    await click('Save changes')
    await click('Settings')
    await click('Duplicate')
    await click('Back to projects')
    assert.equal(await page.locator('article').count(),2)
    await page.getByRole('searchbox').fill('copy')
    page.on('dialog', d => d.accept())
    await click('Edit')
    await click('Settings')
    await click('Delete')
    await click('Clear search')
    assert.equal(await page.locator('article').count(),1)
    await page.evaluate(project=>{
        const key='hoprift.studio.v1.user1'
        localStorage[key]=JSON.stringify([project,...JSON.parse(localStorage[key])])
    },switchback)
    await page.reload()
    await page.locator('article').filter({hasText:'Switchback'}).getByRole('button',{name:'Play'}).click()
    const player=page.frameLocator('iframe[title="Kern preview"]')
    const play=player.getByRole('button',{name:'Play',exact:true})
    await play.waitFor({timeout:15000})
    const previewOrigin=site?'https://preview.hoprift.ahsmus.com':'http://localhost:5195'
    await page.evaluate(origin=>{
        const source=document.querySelector<HTMLIFrameElement>('iframe[title="Kern preview"]')!.contentWindow
        for(const [url,windowRef] of [[origin,window],[location.origin,source]] as const) {
            window.dispatchEvent(new MessageEvent('message',{source:windowRef,origin:url,data:{type:'player.start'}}))
        }
    },previewOrigin)
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage['hoprift.studio.v1.user1'])[0].runs),0)
    await click('Edit')
    await page.getByRole('log').waitFor()
    assert.equal(await page.getByRole('button',{name:/^(60|90) seconds$/}).count(),0)
    await play.click({timeout:15000})
    await page.keyboard.down('ArrowUp')
    await player.getByText(/You won!.*3 \/ 3/).waitFor({timeout:12000})
    await page.keyboard.up('ArrowUp')
    await page.locator('.play-preview[data-best="3"]').waitFor()
    await click('Restart preview')
    await play.waitFor()
    await player.getByText('60s · 0 / 3').waitFor()
    await click('Settings')
    await page.getByText('90',{exact:true}).click()
    await click('Save changes')
    await player.getByText('90s · 0 / 3').waitFor()
    await click('History')
    await click('Restore version 1')
    await player.getByText('60s · 0 / 3').waitFor()
    const history=await page.evaluate(()=>JSON.parse(localStorage['hoprift.studio.v1.user1'])[0].versions)
    assert.deepEqual(history.map((v:{config:{definition:{seconds:number}}})=>v.config.definition.seconds),[60,90,60])
    assert.deepEqual(history[0].config.definition.pin,history[2].config.definition.pin)
    await click('Back to projects')
    assert.equal(page.frames().length,2)
    await page.route('**/*.wasm*',route=>route.abort())
    await page.locator('article').filter({hasText:'Switchback'}).getByRole('button',{name:'Play'}).click()
    await page.getByRole('alert').filter({hasText:'Preview unavailable'}).waitFor({timeout:18000})
    await page.unroute('**/*.wasm*')
    await click('Back to projects')
    code = 'user2'
    await page.reload()
    await page.locator('#idea').fill('Dodge spikes')
    await click('Create game')
    await click('Back to projects')
    assert.equal(await page.getByText('Orbit II').count(),0)
    const bridge = page.frame({url:platform + '/account-bridge.html'})
    assert(bridge)
    await bridge.evaluate(() => {
        localStorage.setItem('hoprift.studio.v1.user3',JSON.stringify([{
            id:'previous',title:'Previous game',mode:'collect',theme:'Ocean',
            difficulty:'Normal',runs:3,best:12,updated:Date.now()
        }]))
    })
    code = 'user3'
    await page.reload()
    await click(/Previous game/)
    await page.locator('.play-preview[data-best="12"]').waitFor()
    await click('Settings')
    await click('Delete')
    await page.reload()
    await page.getByText('Projects (0)').waitFor()
    code = ''
    await page.frame({url:platform + '/account-bridge.html'})!.evaluate(() => {
        new BroadcastChannel('hoprift.account').postMessage('sync')
    })
    await page.getByText('Sign in on Hoprift',{exact:false}).waitFor()
    assert.deepEqual(errors,[])
    if(!site) await testServer(browser)
    console.log('Studio passed')
} finally {
    await browser?.close()
    await server?.close()
}
