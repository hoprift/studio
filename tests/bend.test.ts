import {bend} from './bend.ts'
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
    const project=()=>page.evaluate(()=>JSON.parse(localStorage['hoprift.studio.v1.offline'])[0])
    await page.goto('http://127.0.0.1:5294/?local')
    await bend(page,project)
    assert.deepEqual(errors,[])
}catch(e){
    if(page&&process.env.STUDIO_SHOTS)await page.screenshot({path:join(process.env.STUDIO_SHOTS,'bend-error.png')})
    if(page)console.error((await page.locator('body').innerText()).slice(-800))
    throw e
}finally{
    await browser?.close()
    await server?.close()
    rmSync(root,{recursive:true,force:true})
}
