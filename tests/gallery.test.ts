import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { serve } from '../scripts/dev.ts'
import type { Project } from '../src/lib/model.ts'

const server=await serve(5794,5795)
let browser
try {
    browser=await chromium.launch({channel:'msedge'})
    const page=await browser.newPage()
    const errors:Error[]=[]
    page.on('pageerror',e=>errors.push(e))
    page.setDefaultTimeout(8000)
    const home='http://127.0.0.1:5794/'
    const read=():Promise<Project[]>=>page.evaluate(()=>JSON.parse(localStorage['hoprift.studio.v1.offline']))
    await page.goto(home+'?local')
    await page.getByText('Browse all games').click()
    await page.getByRole('heading',{name:'All games'}).waitFor()
    await page.reload()
    await page.locator('.all-games').waitFor()
    for (const width of [320,768,1440]) {
        await page.setViewportSize({width,height:900})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if(process.env.GALLERY_SHOTS) await page.screenshot({path:'dist/gallery-'+width+'.png',fullPage:true})
    }
    const search=page.getByRole('searchbox')
    await search.fill('riptide')
    assert.equal(await page.locator('article').count(),1)
    await page.getByText('Copy to my projects').click()
    await page.locator('.project-title h1').waitFor()
    const first=(await read())[0]
    assert.equal(first.mode,'dodge')
    await page.locator('#idea').fill('Collect stars in the forest')
    await page.locator('#idea').press('Enter')
    await page.waitForFunction(()=>JSON.parse(localStorage['hoprift.studio.v1.offline'])[0].mode==='collect')
    const edited=(await read())[0]
    await page.getByRole('button',{name:'Settings',exact:true}).click()
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}))
    await page.getByText('Copy game link').click()
    const url=await page.getByLabel('Game link',{exact:true}).inputValue()
    assert(!decodeURIComponent(url).includes('Collect stars in the forest'))
    const friend=await browser.newPage()
    friend.setDefaultTimeout(8000)
    friend.on('pageerror',e=>errors.push(e))
    await friend.goto(url)
    await friend.locator('article').filter({hasText:'Shared with you'}).getByRole('button').click()
    await friend.locator('.project-title h1').waitFor()
    const copy:Project=await friend.evaluate(()=>JSON.parse(localStorage['hoprift.studio.v1.offline'])[0])
    assert.notEqual(copy.id,edited.id)
    assert.equal(copy.theme,edited.theme)
    assert.equal(copy.mode,edited.mode)
    assert.deepEqual(copy.chat,[])
    assert.equal(copy.runs,0)
    await friend.locator('#idea').fill('Dodge spikes')
    await friend.locator('#idea').press('Enter')
    await friend.waitForFunction(()=>JSON.parse(localStorage['hoprift.studio.v1.offline'])[0].mode==='dodge')
    assert.deepEqual((await read())[0],edited)
    await page.getByRole('button',{name:'All games',exact:true}).click()
    await page.locator('article').filter({hasText:'Spike Barrage'}).first().getByRole('button').click()
    await page.locator('.project-title h1').waitFor()
    assert.equal((await read())[0].title,'Spike Barrage (copy 2)')
    await page.goBack()
    await page.locator('article').filter({hasText:'Switchback'}).getByRole('button').click()
    await page.locator('.project-title h1').waitFor()
    assert.equal((await read())[0].definition?.pin.world.id,'switchback')
    await page.goto(home+'games?local#copy=%FF')
    await page.getByText('This game link is invalid.',{exact:false}).waitFor()
    assert.equal((await read()).length,3)
    assert.deepEqual(errors,[])
    console.log('Gallery and cross-profile copies passed')
} finally {
    await browser?.close()
    await server.close()
}
