import {alpine} from './alpine.ts'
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
    async function win(){
        await frame.locator('#play').click()
        await page.keyboard.down('ArrowUp')
        try{await frame.getByText(/You won!.*3 \/ 3/).waitFor()}finally{await page.keyboard.up('ArrowUp')}
        await page.locator('.play-preview[data-best="3"]').waitFor()
        console.log('Won · 3/3')
    }
    await page.goto('http://127.0.0.1:5294/?local')
    await alpine(page,project,win)
    const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await click('Back to projects')
    await page.getByRole('button',{name:'Singleplayer',exact:true}).click()
    await page.locator('#idea').fill('Erstelle eine leere Welt aus Sand ohne Straße.')
    await click('Create game')
    await frame.locator('#play:enabled').waitFor()
    assert.equal((await project()).definition.layout.items.length,0)
    await win()
    assert.deepEqual(errors,[])
    console.log('World prompts passed')
}catch(e){
    if(page)console.error((await page.locator('body').innerText()).slice(-800))
    throw e
}finally{
    await browser?.close()
    await server?.close()
    rmSync(root,{recursive:true,force:true})
}
