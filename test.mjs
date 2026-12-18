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
    let code = ''
    await page.route('**/api/**', route => {
        if (!code) return route.fulfill({status:401})
        if (route.request().url().endsWith('/token')) return route.fulfill({json:{token:'test'}})
        assert.equal(route.request().headers().authorization,'Bearer test')
        return route.fulfill({json:{code,name:'Alex',credits:1400,plan:'Creator'}})
    })
    await page.goto(process.env.STUDIO_URL || 'http://127.0.0.1:5194/studio/')
    await page.getByText('Sign in on Hoprift',{exact:false}).waitFor()
    code = 'user1'
    await page.reload()
    await page.getByText('1,400').waitFor()
    const fit = async () => {
        for (const width of [1280,768,390,320]) {
            await page.setViewportSize({width,height:800})
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at '+width)
        }
    }
    const click = name => page.getByRole('button',{name}).first().click()
    await fit()
    if (process.env.PREVIEW) {
        await page.setViewportSize({width:1200,height:800})
        await page.waitForTimeout(500)
        await page.screenshot({path:process.env.PREVIEW})
    }
    await click(/New game/)
    await page.getByLabel('Game title').fill('Orbit')
    await page.getByText('Forest',{exact:true}).click()
    await fit()
    await click('Create game')
    await click('Play')
    await page.keyboard.press('ArrowLeft')
    await fit()
    await click('My games')
    await page.reload()
    await page.getByText('Orbit').waitFor()
    assert.match(await page.locator('.metrics').innerText(),/1\s+playtest\b/)
    await click('Edit')
    await page.getByLabel('Game title').fill('Orbit II')
    await click('Save changes')
    await click('My games')
    await click('Duplicate')
    await click('My games')
    assert.equal(await page.locator('article').count(),2)
    await page.getByRole('searchbox').fill('copy')
    page.on('dialog', d => d.accept())
    await click('Delete')
    await click('Clear search')
    assert.equal(await page.locator('article').count(),1)
    code = 'user2'
    await page.reload()
    await click(/Sunset Sprint/)
    await click('My games')
    assert.equal(await page.getByText('Orbit II').count(),0)
    assert.deepEqual(errors,[])
    console.log('Studio passed')
} finally {
    await browser?.close()
    await server?.close()
}
