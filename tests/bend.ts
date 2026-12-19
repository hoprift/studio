import type {Page} from 'playwright-core'
import type {Definition} from '../player/definition.ts'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {writeFileSync} from 'node:fs'

type WorldProject = {definition:Extract<Definition,{layout:unknown}>}

export async function bend(page:Page,project:()=>Promise<WorldProject>){
    const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const frame=page.frameLocator('iframe[title="Kern preview"]')
    const shots=process.env.STUDIO_SHOTS
    const shot=async (n:string)=>{if(shots)await page.screenshot({path:join(shots,'bend-'+n+'.png')})}
    await page.getByRole('button',{name:'Singleplayer',exact:true}).click()
    await page.locator('#idea').waitFor()
    const editor=page.getByRole('button',{name:/New world|Edit world|Build Marea|Load Copper|Load Frostpine|3D view/})
    assert.equal(await editor.count(),0)
    await page.locator('#idea').fill('Erstelle eine Wüstenwelt mit Oase, Kakteen und vier Toren in beliebiger Reihenfolge.')
    await click('Create game')
    await page.locator('.play-preview[data-revision="1"]').waitFor()
    assert.equal(await editor.count(),0)
    assert.equal(await page.locator('dialog,.world-map,.world-3d').count(),0)
    await page.locator('#idea').waitFor()
    await frame.locator('#play:enabled').waitFor()
    const {definition:def}=await project()
    const l=def.layout
    assert.equal(l.items[0].x,11)
    assert.equal(l.markers.length,5)
    assert.equal(l.paths?.length,2)
    assert.equal(l.strokes?.length,8)
    assert.equal(l.width,80)
    assert.equal(l.ordered,false)
    assert(l.items[0].asset)
    assert.equal(def.pin.assets?.[l.items[0].asset.id],l.items[0].asset.revision)
    assert.equal(def.goals.length,4)
    if(shots)writeFileSync(join(shots,'copper-bend.json'),JSON.stringify(l,null,2))
    await shot('play')
    console.log('Copper Bend',def.pin)
    await frame.locator('#play').click()
    await page.keyboard.down('ArrowUp')
    try{await frame.getByText(/You won!.*4 \/ 4/).waitFor()}finally{await page.keyboard.up('ArrowUp')}
    await page.locator('.play-preview[data-best="4"]').waitFor()
    await page.locator('.studio[aria-busy=false]').waitFor()
    await page.reload()
    await frame.locator('#play:enabled').waitFor()
    assert.deepEqual((await project()).definition,def)
    await page.locator('#idea').fill('Zwei Tore reichen zum Sieg.')
    await page.locator('#idea').press('Enter')
    await page.locator('.play-preview[data-revision="2"]').waitFor()
    await frame.locator('#play:enabled').waitFor()
    await frame.locator('#play').click()
    await page.keyboard.down('ArrowUp')
    try{await frame.getByText(/You won!.*2 \/ 2/).waitFor()}finally{await page.keyboard.up('ArrowUp')}
    await page.locator('.studio[aria-busy=false]').waitFor()
    console.log('Copper Bend 4/4 and 2/2')
    return def
}