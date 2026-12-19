import {openSavedHistory,duplicateFromLibrary} from './project-actions.ts'
import type {ChildProcess} from 'node:child_process'
import type {Browser,Page,LaunchOptions} from 'playwright-core'
import {bend} from './bend.ts'
import {alpine} from './alpine.ts'
import {chromium} from 'playwright-core'
import {execFileSync,spawn} from 'node:child_process'
import {createServer as socketServer} from 'node:net'
import {once} from 'node:events'
import {resolve} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {serve} from '../scripts/dev.ts'

type Packet = {files:Record<string,string>}
type World = {
    props:{id:string,ref:{asset:string,revision:number},collider:string,scale:number,yaw:number,position:number[]}[]
    markers:{position:number[]}[]
    colliders:{size:number[]}[]
    terrain:{roads:unknown[],water:{sea:{enabled:boolean}}}
}
const vitePath='../../hoprift/node_modules/vite/dist/node/index.js'
const {createServer}:typeof import('vite')=await import(vitePath)

const origin='http://127.0.0.1:5189'
const studio='http://127.0.0.1:5194/'
const projects=origin+'/api/studio/projects'
const platform=resolve('../gameengine/platform')
const docker=(...args:string[])=>execFileSync('docker',args,{encoding:'utf8'}).trim()
const password=crypto.randomUUID()
const owner={email:crypto.randomUUID()+'@example.com',name:'Marea owner',password}
const authSecret=crypto.randomUUID()+crypto.randomUUID()
let db!:string,host,editor,browser!:Browser,page!:Page,api:ChildProcess|undefined,auth:ChildProcess|undefined
const errors:string[]=[]
async function waitFor(url:string,child:ChildProcess){
    for(let i=0;i<100;i++){
        if(child.exitCode!==null)throw Error('Server exited '+child.exitCode)
        try{if((await fetch(url)).ok)return}catch{}
        await delay(150)
    }
    throw Error('Server not ready '+url)
}
async function start(database:string){
    const port=docker('port',db,'5432/tcp').split(':').pop()
    const env={...process.env,RENDER:'false',HOPRIFT_ORIGIN:origin,BETTER_AUTH_SECRET:authSecret,
        DATABASE_URL:'postgres://postgres:'+password+'@127.0.0.1:'+port+'/'+database,
        FORMA_ROOT:resolve('../agent-threejs-os')}
    const opts={env,cwd:platform,stdio:'inherit' as const,windowsHide:true}
    auth=spawn(process.execPath,['auth.ts'],opts)
    await waitFor('http://127.0.0.1:5190/healthz',auth)
    api=spawn(resolve(platform,'api/target/debug/hoprift-api'+(process.platform==='win32'?'.exe':'')),[],opts)
    await waitFor('http://127.0.0.1:5191/healthz',api)
}
async function stop(){
    for(const child of [api,auth])if(child?.pid&&child.exitCode===null&&!child.killed){
        const done=once(child,'exit')
        child.kill()
        await done
    }
}
const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
const frame=()=>page.frameLocator('iframe[title="Kern preview"]')
async function ready(revision:number){
    await page.locator('.play-preview[data-revision="'+revision+'"]').waitFor()
    await frame().locator('#play:enabled').waitFor()
    await page.locator('[aria-busy="false"].studio').waitFor()
}
async function win(){
    await frame().locator('#play').click()
    await page.keyboard.down('ArrowUp')
    try{await frame().getByText(/You won!.*3 \/ 3/).waitFor()}finally{await page.keyboard.up('ArrowUp')}
    await page.locator('.play-preview[data-best="3"]').waitFor()
    await page.locator('[aria-busy="false"].studio').waitFor()
}
async function login(account:typeof owner,method='sign-in/email'){
    const ctx=await browser.newContext({viewport:{width:1440,height:940}})
    const request=ctx.request
    const post=async(path:string,data:object)=>{
        const r=await request.post(origin+'/api/auth/'+path,{headers:{origin},data})
        assert.equal(r.status(),200,path)
    }
    await post(method,account)
    const {token}=await (await request.get(origin+'/api/auth/token')).json()
    const headers={authorization:'Bearer '+token,origin}
    const access=async(path='',status=200,options={})=>{
        const r=await request.fetch(projects+path,{headers,...options})
        assert.equal(r.status(),status,path)
        if(status===200)return r.json()
    }
    page=await ctx.newPage()
    page.setDefaultTimeout(40000)
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    page.on('response',r=>{if(r.status()>=400)console.error(r.status(),new URL(r.url()).pathname)})
    return {access,logout:async()=>{await post('sign-out',{});await access('',401);await ctx.close()}}
}
const launch=(opt:LaunchOptions)=>chromium.launch({...opt,args:['--enable-unsafe-swiftshader']})
try{
    // Never send signup requests to an existing development instance.
    for(const [port,host] of [[5189,'127.0.0.1'],[5190,'127.0.0.1'],[5191,'127.0.0.1'],[5194,'127.0.0.1'],[5195,'localhost']] as const){
        const probe=socketServer().listen(port,host)
        await once(probe,'listening')
        await new Promise(resolve=>probe.close(resolve))
    }
    db=docker('run','--rm','-d','-p','127.0.0.1::5432','-e','POSTGRES_PASSWORD='+password,'postgres:16-alpine')
    const pg=(...args:string[])=>docker('exec',db,...args)
    for(let i=0;i<100;i++){
        try{pg('pg_isready','-h','127.0.0.1','-U','postgres');break}catch{await delay(200)}
    }
    await start('postgres')
    host=await createServer({root:resolve('../hoprift')})
    await host.listen()
    editor=await serve()
    browser=await launch({channel:'msedge'})
    let user=await login(owner,'sign-up/email')
    await page.goto(studio)
    await page.getByRole('button',{name:'Singleplayer',exact:true}).click()
    await page.locator('#idea').fill('Erstelle eine Insel mit einem Dorf und Hafen.')
    await click('Create game')
    await ready(1)
    const url=page.url()
    const path='/'+url.split('/').pop()
    const get=async(id=path)=>(await user.access(id)).project
    const first=await get()
    const files=path+'/islands/'+first.definition.pin.manifestHash
    const packet=await user.access(files)
    const world=(p:Packet):World=>JSON.parse(Buffer.from(p.files['world.json'],'base64').toString())
    const lamps=(p:Packet)=>world(p).props.filter(p=>p.id.includes('lamp')).length
    assert.equal(lamps(packet),6)
    await win()
    console.log('Edge: created and played 3/3')
    await page.locator('#idea').fill('Füge vier weitere Laternen am Hafen hinzu.')
    await page.locator('#idea').press('Enter')
    await ready(2)
    const second=await get()
    assert.equal(lamps(await user.access(path+'/islands/'+second.definition.pin.manifestHash)),10)
    await user.access(path,409,{method:'PUT',data:{requestId:crypto.randomUUID(),baseVersion:first.version,project:first}})
    await user.access(path,400,{method:'PUT',data:{requestId:crypto.randomUUID(),baseVersion:second.version,project:first}})
    await user.logout()
    await browser.close()
    const brave=process.env.BRAVE_PATH||'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'
    assert.ok(existsSync(brave),'Set BRAVE_PATH for second browser')
    browser=await launch({executablePath:brave})
    user=await login(owner)
    await page.goto(url)
    await ready(2)
    assert.deepEqual((await get()).definition,second.definition)
    console.log('Brave: signed back in, ten lights')
    await openSavedHistory(page)
    await click('Restore version 1')
    await ready(1)
    assert.deepEqual((await get()).definition,first.definition)
    await duplicateFromLibrary(page)
    await page.waitForURL(u=>u.href!==url&&u.pathname.startsWith('/project/'))
    await ready(1)
    const copy='/'+page.url().split('/').pop()
    assert.deepEqual((await get(copy)).definition,first.definition)
    await page.locator('#idea').fill('Add four lanterns at the pier')
    await page.locator('#idea').press('Enter')
    await ready(2)
    assert.equal((await get(copy)).definition.extra,true)
    assert.deepEqual((await get()).definition,first.definition)
    await click('Settings')
    await click('Delete project')
    await page.getByRole('dialog').getByText('Delete',{exact:true}).click()
    await page.waitForURL(studio)
    await user.access(copy,404)
    await user.access(copy+'/islands/'+first.definition.pin.manifestHash,404)
    assert.equal(pg('psql','-U','postgres','-Atc',"SELECT count(*) FROM studio_islands WHERE project='"+copy.slice(1)+"'"),'0')
    await user.logout()
    const other=await login({...owner,email:crypto.randomUUID()+'@example.com'},'sign-up/email')
    assert.deepEqual((await other.access()).projects,[])
    for(const route of [path,files,path+'/versions'])await other.access(route,404)
    await other.access(path,404,{method:'PUT',data:{requestId:crypto.randomUUID(),baseVersion:1,project:first}})
    await other.logout()
    console.log('Restore, independent duplicate, deletion, conflicts and account isolation passed')
    await stop()
    pg('pg_dump','-U','postgres','-Fc','-f','/tmp/marea.dump','postgres')
    pg('createdb','-U','postgres','recovered')
    pg('pg_restore','-U','postgres','-e','-d','recovered','/tmp/marea.dump')
    await start('recovered')
    user=await login(owner)
    await page.goto(url)
    await ready(1)
    assert.deepEqual(await user.access(files),packet)
    await win()
    await page.locator('#idea').fill('Add four lanterns at the pier')
    await page.locator('#idea').press('Enter')
    await ready(3)
    await win()
    const current=await get()
    const change={method:'PUT',data:{requestId:crypto.randomUUID(),baseVersion:current.version,project:{...current,forma:false}}}
    const [a,b]=await Promise.all([user.access(path,200,change),user.access(path,200,change)])
    assert.deepEqual(a,b)
    assert.equal(a.project.version,current.version+1)
    assert.equal(a.project.definition.pin.world.revision,4)
    assert.equal((await get()).version,current.version+1)
    console.log('Concurrent retry produced one new version')
    await click('Back to projects')
    const worldPath=()=>'/'+page.url().split('/').pop()
    const {first:valley,second:edited}=await alpine(page,()=>get(worldPath()),win)
    const worldId=worldPath()
    const packetAt=(def:{pin:{manifestHash:string}})=>user.access(worldId+'/islands/'+def.pin.manifestHash)
    const initial=world(await packetAt(valley))
    const modified=world(await packetAt(edited))
    assert.equal(initial.props.length,32)
    assert.equal(initial.markers[1].position[0],-11)
    assert.equal(modified.props.length,33)
    const bench=modified.props.find(p=>p.ref.asset==='bench')
    assert(bench)
    assert.equal(bench.collider,'none')
    assert.equal(bench.scale,1.1)
    assert.ok(Math.abs(bench.yaw-Math.PI/4)<.00001)
    assert.deepEqual(bench.position,[0,0,10])
    assert.equal(modified.colliders.length,4)
    const before=await get(worldId)
    await user.access(worldId,400,{method:'PUT',data:{requestId:crypto.randomUUID(),baseVersion:before.version,
        project:{...before,forma:{...valley.layout,items:[{...valley.layout.items[0],kind:'unknown'}]}}}})
    assert.deepEqual(await get(worldId),before)
    await duplicateFromLibrary(page)
    await page.waitForURL(u=>u.pathname!=='/project'+worldId&&u.pathname.startsWith('/project/'))
    await frame().locator('#play:enabled').waitFor()
    assert.deepEqual((await get(worldPath())).definition,valley)
    console.log('Frostpine account, export, invalid input rollback and duplicate passed')
    await click('Back to projects')
    const copper=await bend(page,()=>get(worldPath()))
    const bundle=await user.access(worldPath()+'/islands/'+copper.pin.manifestHash)
    const scene=world(bundle)
    assert.equal(scene.terrain.roads.length,2)
    assert.equal(scene.terrain.water.sea.enabled,true)
    assert.equal(scene.markers.length,5)
    assert.equal(scene.props[0].ref.revision,copper.layout.items[0].asset?.revision)
    assert.equal(scene.props[0].position[0],11)
    assert.equal(scene.colliders[0].size[0],80)
    console.log('Copper Bend server package verified')
    assert.deepEqual(errors,[])
    console.log('Fresh PostgreSQL database restored, identical package, 3/3 before and after new revision')
}catch(e){
    if(page&&!page.isClosed())console.error((await page.locator('body').innerText()).slice(-600))
    throw e
}finally{
    await browser?.close()
    await editor?.close()
    await host?.close()
    await stop()
    if(db)docker('stop','-t','2',db)
}