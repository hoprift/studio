import {chromium,type Page} from 'playwright-core'
import assert from 'node:assert/strict'
import {serve} from '../scripts/dev.ts'
const server=await serve(5794,5795)
const url='http://127.0.0.1:5794'
let browser
try{
    browser=await chromium.launch({channel:'msedge'})
    const host=await browser.newPage()
    const guest=await browser.newPage()
    const errors:Error[]=[]
    function observer(page:Page){
        let joins=0,x=0
        page.on('pageerror',e=>errors.push(e))
        page.on('websocket',socket=>{
            if(!socket.url().includes('/local-rooms/'))return
            joins++
            socket.on('framereceived',({payload})=>{
                const frame=JSON.parse(String(payload))
                x=frame.packet.changes.Coral?.position?.[0]??x
            })
        })
        return {get x(){return x},get joins(){return joins}}
    }
    const coral=observer(host),mint=observer(guest)
    await host.goto(url+'/?local&prompt=Collect%20stars')
    await host.getByRole('button',{name:'Multiplayer',exact:true}).waitFor()
    await host.locator('#idea').press('Enter')
    const entry=host.getByRole('link',{name:'Open local two-player room'})
    await entry.waitFor()
    await host.goto(new URL((await entry.getAttribute('href'))!,url).href)
    await host.locator('output').filter({hasText:'waiting'}).waitFor()
    await host.getByRole('button',{name:'Invite'}).click()
    const link=new URL((await host.locator('#invite a').getAttribute('href'))!,host.url())
    assert.ok(!link.hash.includes('guest='))
    const rejected=await host.evaluate(()=>new Promise<boolean>(resolve=>{
        const ws=new WebSocket('ws://'+location.host+'/local-rooms/'+new URLSearchParams(location.hash.slice(1)).get('room'),'invalid')
        ws.onopen=()=>resolve(false)
        ws.onerror=()=>resolve(true)
    }))
    assert.equal(rejected,true)
    await guest.goto(link.href)
    const playing=guest.locator('output').filter({hasText:/playing.*Coral.*Mint/})
    await playing.waitFor()
    await host.keyboard.down('ArrowLeft')
    await guest.waitForTimeout(950)
    await host.keyboard.up('ArrowLeft')
    assert.ok(coral.x<150&&mint.x===coral.x)
    await guest.reload()
    await playing.waitFor()
    assert.equal(mint.joins,2)
    assert.ok(mint.x<150)
    await host.locator('output').filter({hasText:'ended'}).waitFor({timeout:60000})
    await guest.locator('output').filter({hasText:'ended'}).waitFor()
    assert.equal(await host.locator('output').textContent(),await guest.locator('output').textContent())
    assert.deepEqual(errors,[])
    console.log('Both seats received the same result after reconnect')
}finally{
    await browser?.close()
    await server.close()
}
