import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {serve} from '../scripts/dev.ts'
import type {Project} from '../src/lib/model.ts'

process.env.VITE_STUDIO_MODELS='fixture/model'
const server=await serve(5694,5695)
let browser
try {
    browser=await chromium.launch(process.env.BRAVE_PATH ? {executablePath:process.env.BRAVE_PATH} : {channel:'msedge'})
    const page=await browser.newPage({viewport:{width:1440,height:900}})
    const errors:Error[]=[]
    page.on('pageerror',error=>errors.push(error))
    page.setDefaultTimeout(8000)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const input=page.locator('#idea')
    const projects=():Promise<Project[]>=>page.evaluate(()=>JSON.parse(localStorage['hoprift.studio.v1.offline']))
    const submit=async(prompt:string)=>{
        await input.fill(prompt)
        await input.press('Enter')
    }
    const turns=page.locator('.turn-actions')
    await page.goto('http://127.0.0.1:5694/?local&prompt=Collect%20stars')
    await button('Multiplayer').waitFor()
    assert.equal(await input.count(),0)
    await button('Multiplayer').click()
    assert.equal(await input.inputValue(),'Collect stars')
    const model=page.getByLabel('Model',{exact:true})
    assert.match(await model.innerText(),/0 tokens/)
    await model.click()
    assert(await page.getByRole('menuitemradio',{name:/fixture\/model/}).isDisabled())
    await page.keyboard.press('Escape')
    await submit('Collect stars in the ocean on easy')
    await turns.first().waitFor()
    const original=(await projects())[0]
    await button('Context').click()
    assert.equal(original.playerMode,'multiplayer')
    const instructions=page.getByLabel('Project instructions')
    await instructions.fill('Forest, Hard')
    await button('Save context').click()
    await page.reload()
    assert.equal(await instructions.inputValue(),'Forest, Hard')
    const chat=page.locator('.chat-link').first()
    await chat.click()
    const mode=page.getByLabel('Chat mode')
    await mode.click()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    assert.equal(await mode.innerText(),'Ask')
    await button('Enlarge Game render').waitFor()
    await button('Enter fullscreen').click()
    await button('Attach screenshot to chat').click()
    await page.locator('.references img').waitFor()
    await submit('What would change if I dodge spikes?')
    await turns.nth(1).waitFor()
    const asked=(await projects())[0]
    assert.equal(asked.mode,original.mode)
    assert.equal(asked.theme,original.theme)
    assert.deepEqual(asked.versions,original.versions)
    assert.match(asked.chat![1].images![0],/^data:image\//)
    assert.match(await turns.nth(1).innerText(),/Ask.*0 tokens/)
    await turns.nth(1).getByText('Edit').click()
    await page.waitForFunction(value=>document.querySelector<HTMLTextAreaElement>('#idea')?.value===value,asked.chat![1].prompt)
    await button('Remove image 1').click()
    await mode.click()
    await page.getByRole('menuitemradio',{name:'Build'}).click()
    await submit('Dodge spikes')
    await turns.nth(2).waitFor()
    const built=(await projects())[0]
    assert.equal(built.mode,'dodge')
    assert.equal(built.theme,'Forest')
    assert.equal(built.difficulty,'Hard')
    await turns.nth(2).getByText('Regenerate').click()
    await turns.nth(3).waitFor()
    assert.equal((await projects())[0].chat![3].prompt,'Dodge spikes')

    // Fail exactly one project write and retry the unchanged request.
    await page.evaluate(()=>{
        const save=Storage.prototype.setItem
        Storage.prototype.setItem=function(key,value){
            if(key==='hoprift.studio.v1.offline'){
                Storage.prototype.setItem=save
                throw Error('Fixture write failure')
            }
            save.call(this,key,value)
        }
    })
    await submit('Collect stars on easy')
    await button('Retry').waitFor()
    assert.equal((await projects())[0].mode,'dodge')
    await button('Retry').click()
    await turns.nth(4).waitFor()
    assert.equal((await projects())[0].difficulty,'Easy')
    await button('Assets').click()
    const search=page.getByLabel('Search assets')
    await search.fill('WHAT would change')
    assert.equal(await page.locator('.asset-grid button').count(),1)
    for(const category of ['Animations','Props','Images']){
        await button('Filter assets').click()
        await page.getByRole('menuitemradio',{name:category}).click()
        if(category!=='Images') await page.getByText('No matching assets.').waitFor()
    }
    await page.locator('.asset-grid button').filter({hasText:asked.chat![1].prompt}).click()
    await button('Use in chat').click()
    await page.locator('.references img').waitFor()
    await button('Remove image 1').click()
    await button('History').click()
    await page.locator('.version-changes').first().waitFor()
    await button('Play version 1').click()
    const dialog=page.getByRole('dialog',{name:'Play version 1'})
    await dialog.locator('canvas').waitFor()
    await dialog.getByRole('button',{name:'Close'}).click()
    const prior=(await projects())[0].versions![0].number
    await button('Restore version 1').click()
    await page.getByText('Restored from v1').waitFor()
    const restored=(await projects())[0]
    assert.equal(restored.versions![0].number,prior+1)
    assert.equal(restored.theme,original.theme)
    assert.equal(restored.chat!.length,5)
    for(const {clientProcessingMs,tokens} of restored.chat!) {
        assert(clientProcessingMs!==undefined && Number.isInteger(clientProcessingMs) && clientProcessingMs>0 && clientProcessingMs<=3_600_000)
        assert.equal(tokens,0)
    }
    assert.equal(restored.chat![0].clientProcessingMs,original.chat![0].clientProcessingMs)
    await button('Duplicate version 2').click()
    await page.locator('header h1').filter({hasText:'(copy'}).waitFor()
    const [copy,source]=await projects()
    assert.equal(copy.mode,built.mode)
    for (const project of [built,restored,source,copy]) {
        assert.equal(project.playerMode,'multiplayer')
        assert.equal(project.maxPlayers,undefined)
        assert(project.versions?.every(v=>v.config.playerMode==='multiplayer') ?? true)
    }
    assert.equal(copy.theme,built.theme)
    assert.equal(copy.chat?.length,0)
    assert.equal(source.id,original.id)

    // Keep Forma pending until Stop so this also exercises cancellation on fast machines.
    await button('Back to projects').click()
    let release!:()=>void
    const gate=new Promise<void>(resolve=>{release=resolve})
    let attempts=0
    await page.route('**/__studio/island',async route=>{
        attempts++
        await gate
        await route.fulfill({status:400,json:{error:'Late response'}})
    })
    const started=page.waitForRequest('**/__studio/island')
    await button('Singleplayer').click()
    await submit('Build an island with a village and harbor')
    await started
    try { await button('Stop generation').first().click() }
    finally { release() }
    await page.getByText('Stopped',{exact:true}).waitFor().catch(async error=>{
        console.error(attempts,await page.locator('main').innerText())
        throw error
    })
    assert.equal(attempts,1)
    assert.equal((await projects()).length,2)
    assert.deepEqual(errors,[])
    console.log('Studio workflow passed')
} finally {
    await browser?.close()
    await server.close()
}
