import {openSavedHistory} from './project-actions.ts'
import {chromium} from 'playwright-core'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {serve} from '../scripts/dev.ts'

const root=mkdtempSync(join(tmpdir(),'studio-marea-'))
process.env.STUDIO_FORMA_DATA=root
let server,browser,page!:import('playwright-core').Page
try{
    server=await serve(5294,5295)
    browser=await chromium.launch({...(process.env.BRAVE_PATH?{executablePath:process.env.BRAVE_PATH}:{channel:'msedge'}),args:['--enable-unsafe-swiftshader']})
    page=await browser.newPage({viewport:{width:1440,height:940}})
    page.setDefaultTimeout(30000)
    const errors:string[]=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    const frame=page.frameLocator('iframe[title="Kern preview"]')
    const project=()=>page.evaluate(()=>JSON.parse(localStorage['hoprift.studio.v1.offline'])[0])
    const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    async function ready(n:number){
        await page.locator('.play-preview[data-revision="'+n+'"]').waitFor()
        await frame.locator('#play:enabled').waitFor()
        const p=await project()
        assert.equal(p.definition.pin.world.revision,n)
        console.log('Ready',n,p.definition.pin.manifestHash)
        return p
    }
    async function win(){
        await frame.locator('#play').click()
        await page.keyboard.down('ArrowUp')
        try{await frame.getByText(/You won!.*3 \/ 3/).waitFor()}finally{await page.keyboard.up('ArrowUp')}
        await page.locator('.play-preview[data-best="3"]').waitFor()
        console.log('Won · 3/3')
    }
    await page.goto('http://127.0.0.1:5294/?local')
    assert.equal(await page.getByRole('button',{name:'Build Marea island'}).count(),0)
    await page.getByRole('button',{name:'Singleplayer',exact:true}).click()
    await page.locator('#idea').fill('Erstelle eine kleine Insel mit einem Dorf, einem Hafen, Laternen, einem Spawnpunkt und drei Zielmarkern.')
    await click('Create game')
    const first=await ready(1)
    if(process.env.STUDIO_SHOTS)await page.screenshot({path:join(process.env.STUDIO_SHOTS,'island-studio.png')})
    await win()
    const url=page.url()
    await page.goto('about:blank')
    await server.close()
    server=await serve(5294,5295)
    await page.goto(url)
    assert.deepEqual((await ready(1)).definition,first.definition)
    // Direct project URLs reopen in chat.
    await page.locator('#idea').waitFor()
    await page.locator('#idea').fill('Füge vier weitere Laternen am Hafen hinzu.')
    await page.locator('#idea').press('Enter')
    const second=await ready(2)
    assert.notEqual(first.definition.pin.sourceHash,second.definition.pin.sourceHash)
    assert.equal(second.chat.length,2)
    if(process.env.STUDIO_SHOTS)await frame.locator('canvas').screenshot({path:join(process.env.STUDIO_SHOTS,'island-edit.png')})
    await win()
    await openSavedHistory(page)
    await click('Restore version 1')
    await page.locator('.play-preview[data-revision="1"]').waitFor()
    assert.deepEqual((await ready(1)).definition,first.definition)
    assert.deepEqual(errors,[])
    console.log('Island creation, restart, edit, both rounds and history passed')
}catch(e){
    if(page)console.error((await page.locator('body').innerText()).slice(-800))
    throw e
}finally{
    await browser?.close()
    await server?.close()
    rmSync(root,{recursive:true,force:true})
}
