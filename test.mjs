import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.STUDIO_URL ? null : await createServer()
await server?.listen()
let browser
try {
    browser = await chromium.launch(process.env.BRAVE_PATH ? {executablePath:process.env.BRAVE_PATH} : {channel:'msedge'})
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', e => errors.push(e))
    if (process.env.TEST_BUILD) {
        const {resolve,extname,sep} = await import('node:path')
        const {readFile} = await import('node:fs/promises')
        const types = {'.png':'image/png','.html':'text/html','.js':'application/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml'}
        await page.route('https://*.ahsmus.com/**',async route => {
            const url = new URL(route.request().url())
            const root = url.hostname === 'studio.hoprift.ahsmus.com' ? 'dist' : '../hoprift/dist'
            const path = resolve(root,url.pathname === '/' || url.pathname.startsWith('/project/') ? 'index.html' : url.pathname.slice(1))
            if (!path.startsWith(resolve(root) + sep) || !types[extname(path)])
                return route.abort()
            await route.fulfill({body:await readFile(path),contentType:types[extname(path)]})
        })
    }
    const platform = process.env.STUDIO_URL ? 'https://hoprift.ahsmus.com' : 'http://127.0.0.1:5189'
    let code = ''
    await page.route('**/api/**', route => {
        assert.equal(new URL(route.request().url()).origin,platform)
        if (!code) return route.fulfill({status:401})
        if (route.request().url().endsWith('/token')) return route.fulfill({json:{token:'test'}})
        assert.equal(route.request().headers().authorization,'Bearer test')
        return route.fulfill({json:{code,name:'Alex',credits:1400,plan:'Creator'}})
    })
    await page.goto(process.env.STUDIO_URL || 'http://127.0.0.1:5194/')
    await page.getByText('Sign in on Hoprift',{exact:false}).waitFor()
    code = 'user1'
    await page.reload()
    await page.locator('.balance').waitFor()
    const profile = page.getByRole('link',{name:'Alex',exact:true})
    await profile.locator('.player-avatar svg').waitFor()
    assert.equal(await profile.getAttribute('href'),platform + '/#profile')
    const fit = async () => {
        for (const width of [1280,768,390,320]) {
            await page.setViewportSize({width,height:800})
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at '+width)
        }
    }
    const click = name => page.getByRole('button',{name}).first().click()
    async function checkPromptFocus() {
        await page.locator('.prompt').click({position:{x:6,y:18}})
        assert(await page.locator('#idea').evaluate(input =>
            input === document.activeElement && getComputedStyle(input).outlineStyle === 'none' &&
            getComputedStyle(input.parentElement).outlineStyle === 'solid'))
    }
    await fit()
    await checkPromptFocus()
    if (process.env.PREVIEW) {
        await page.setViewportSize({width:1200,height:800})
        await page.waitForTimeout(500)
        await page.screenshot({path:process.env.PREVIEW})
    }
    await page.getByText('Projects (0)').waitFor()
    await page.locator('.balance').hover()
    await page.getByRole('tooltip').getByText('Creator').waitFor()
    await page.locator('input[type=file]').setInputFiles('public/pricing.png')
    await page.locator('.references img').waitFor()
    await page.locator('#idea').fill('Sterne im Wald sammeln')
    await click('Create game')
    await page.getByText(/Preview ready/).waitFor()
    assert.match(page.url(),/\/project\//)
    await page.locator('#idea').fill('Make it harder in the ocean')
    await page.locator('#idea').press('Enter')
    const stats = page.locator('.preview-stats')
    await stats.getByText(/Ocean · collect · Hard/).waitFor()
    await page.reload()
    await page.getByRole('log').getByText(/Ocean · collect · Hard/).waitFor()
    await checkPromptFocus()
    for (const [width,height] of [[1920,1080],[1536,720],[1024,768]]) {
        await page.setViewportSize({width,height})
        await page.waitForTimeout(250)
        const panel = await page.locator('.panel').boundingBox()
        const preview = await page.locator('.play-preview').boundingBox()
        assert(panel.x >= 56 && preview.x + preview.width >= width - 24)
        assert(panel.height === preview.height && Math.abs(panel.y + panel.height - height) < 24)
        assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight))
    }
    await page.setViewportSize({width:1366,height:850})
    if (process.env.SESSION_PREVIEW) {
        await page.waitForTimeout(500)
        await page.screenshot({path:process.env.SESSION_PREVIEW,fullPage:true})
    }
    await click('Phone preview')
    assert((await page.locator('canvas').boundingBox()).width <= 390)
    await click('Desktop preview')
    await click('Enter fullscreen')
    await click('Exit fullscreen')
    await page.locator('#idea').fill('Ocean '.repeat(300))
    await page.locator('#idea').press('Enter')
    await page.getByRole('log').getByText(/Already set/).waitFor()
    assert(await page.getByRole('log').evaluate(log =>
        log.scrollHeight > log.clientHeight && log.scrollHeight - log.clientHeight - log.scrollTop < 2))
    assert(await page.locator('.prompt').evaluate(box => box.getBoundingClientRect().bottom < innerHeight))
    await click('Dodge spikes')
    await stats.getByText(/Ocean · dodge · Hard/).waitFor()
    await click('History')
    await click('Restore version 2')
    await stats.getByText(/Ocean · collect · Hard/).waitFor()
    await page.getByText('Restored from v2').waitFor()
    await fit()
    await click('Sterne im Wald')
    await page.reload()
    await page.locator('.reference').waitFor()
    await page.getByRole('log').getByText('Dodge spikes').waitFor()
    await stats.getByText(/Ocean · collect · Hard/).waitFor()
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
    await click('My games')
    await page.reload()
    await page.getByRole('heading',{name:'Orbit'}).waitFor()
    await page.locator('.balance').hover()
    assert.match(await page.locator('#usage').innerText(),/1\s+playtest\b/)
    await page.locator('article').getByRole('button',{name:'Play'}).click()
    await page.locator('.workspace[data-view=Play]').waitFor()
    await click('My games')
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
    await click('My games')
    assert.equal(await page.locator('article').count(),2)
    await page.getByRole('searchbox').fill('copy')
    page.on('dialog', d => d.accept())
    await click('Edit')
    await click('Settings')
    await click('Delete')
    await click('Clear search')
    assert.equal(await page.locator('article').count(),1)
    code = 'user2'
    await page.reload()
    await page.locator('#idea').fill('Dodge spikes')
    await click('Create game')
    await click('My games')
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
    await page.getByText(/Best score 12/).waitFor()
    await click('Settings')
    await click('Delete')
    await page.reload()
    await page.getByText('Projects (0)').waitFor()
    code = ''
    await page.frame({url:platform + '/account-bridge.html'}).evaluate(() => {
        new BroadcastChannel('hoprift.account').postMessage('sync')
    })
    await page.getByText('Sign in on Hoprift',{exact:false}).waitFor()
    assert.deepEqual(errors,[])
    console.log('Studio passed')
} finally {
    await browser?.close()
    await server?.close()
}
