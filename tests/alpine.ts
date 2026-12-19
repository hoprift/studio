import {openSavedHistory} from './project-actions.ts'
import type {Page} from 'playwright-core'
import type {Definition} from '../player/definition.ts'
import assert from 'node:assert/strict'
import {join} from 'node:path'

type WorldProject = {definition:Extract<Definition,{layout:unknown}>}

export async function alpine(page:Page,project:()=>Promise<WorldProject>,win:()=>Promise<void>){
    const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const frame=page.frameLocator('iframe[title="Kern preview"]')
    async function ready(n:number){
        await page.locator('.play-preview[data-revision="'+n+'"]').waitFor()
        await frame.locator('#play:enabled').waitFor()
        await page.locator('.studio[aria-busy=false]').waitFor()
        const {definition}=await project()
        assert.equal(definition.pin.world.id,'studio')
        assert.equal(definition.pin.world.revision,n)
        console.log('Frostpine',n,definition.layout.items.length,definition.pin.manifestHash)
        return definition
    }
    await page.getByRole('button',{name:'Singleplayer',exact:true}).click()
    await page.locator('#idea').fill('Erstelle einen verschneiten Bergpass mit Tannen und drei Toren.')
    await click('Create game')
    const first=await ready(1)
    assert.equal(first.layout.items.length,32)
    assert.equal(first.layout.markers[1].x,-11)
    assert.equal(first.layout.markers[0].x,-24)
    if(process.env.STUDIO_SHOTS)await page.screenshot({path:join(process.env.STUDIO_SHOTS,'frostpine-play.png')})
    await win()
    await page.reload()
    assert.deepEqual(await ready(1),first)
    await page.locator('#idea').fill('Füge eine Bank hinzu, 45 Grad gedreht, Größe 1,1 und ohne Kollision.')
    await page.locator('#idea').press('Enter')
    const second=await ready(2)
    assert.deepEqual(second.layout.items.at(-1),{x:0,z:10,kind:'bench',angle:45,scale:1.1,solid:false})
    assert.notEqual(first.pin.manifestHash,second.pin.manifestHash)
    await win()
    await openSavedHistory(page)
    await click('Restore version 1')
    assert.deepEqual(await ready(1),first)
    return {first,second}
}