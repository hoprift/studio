import {openSavedHistory,duplicateFromLibrary} from './project-actions.ts'
import type {Browser,Page} from 'playwright-core'
import type {TestApi} from './api.test.ts'
import type {Project} from '../src/lib/model.ts'
import assert from 'node:assert/strict'
import {course} from '../player/definition.ts'
import {build} from 'vite'

type Row = {project:Project,version:number,saved:number}
type FixtureRequest = {action:string,requestId:string,payload:{id?:string,newId?:string,version?:number,baseVersion?:number,project?:Project}}

export const switchback={id:crypto.randomUUID(),title:'Switchback',playerMode:'singleplayer',mode:'collect',difficulty:'Normal',
    theme:'Ocean',definition:course,runs:0,best:0,updated:Date.now(),chat:[]} satisfies Project

export const localBridge=`<script>
async function refresh(){
    const auth=await fetch('/api/auth/token')
    const profile=auth.ok?await (await fetch('/api/me',{headers:{authorization:'Bearer test'}})).json():null
    parent.postMessage({type:'hoprift.profile',profile,legacy:profile&&localStorage.getItem('hoprift.studio.v1.'+profile.code)},'*')
}
new BroadcastChannel('hoprift.account').onmessage=refresh
window.onmessage=e=>{if(e.data==='hoprift.profile')refresh()}
</script>`

const platform='http://127.0.0.1:5189'
const studio='http://127.0.0.1:5194/'
const path='/api/studio/projects'
async function landing() {
    const bundle=await build({configFile:false,root:'../hoprift',logLevel:'error',
        define:{'import.meta.env.DEV':'true'},
        build:{write:false,lib:{entry:'src/entries/account-bridge.ts',name:'Bridge',formats:['iife']}}})
    const result = Array.isArray(bundle) ? bundle[0] : bundle
    assert('output' in result)
    const chunk = result.output[0]
    assert(chunk.type==='chunk')
    return '<script>'+chunk.code+'</script>'
}

function fixture() {
    const records=new Map<string,Map<string,Row[]>>()
    return async (user:string,request:FixtureRequest)=>{
        const {action,payload:p,requestId}=request
        assert.match(requestId,/^[a-f0-9-]{36}$/)
        if(!records.has(user)) records.set(user,new Map())
        const all=records.get(user)!
        const versions=all.get(p.id!)
        const head=versions?.[0].project
        if(action==='list') return {projects:[...all.values()].map(v=>v[0].project)}
        if(action==='versions') return {versions}
        if(action!=='create' && p.baseVersion!==head?.version) return 409
        if(action==='delete') return {ok:all.delete(p.id!)}
        const project=action==='restore'?{...versions!.find(v=>v.version===p.version)!.project}:
            action==='duplicate'?{...head!,id:p.newId!}:p.project!
        const rows=all.get(project.id)??[]
        if(action==='create' && rows.length) return 409
        project.version=rows.length+1
        rows.unshift({project,version:project.version,saved:Date.now()})
        all.set(project.id,rows)
        return {project}
    }
}
const mock=localBridge.replace('profile,legacy','profile,studioApi:1,legacy')+`
<script>
addEventListener('message',async e=>{
    if(e.data?.type!=='hoprift.studio.request')return
    const response=await fetch('/api/fixture',{method:'POST',body:JSON.stringify(e.data)})
    parent.postMessage({type:'hoprift.studio.response',requestId:e.data.requestId,
        status:response.status,data:response.ok?await response.json():null},e.origin)
})
</script>`

export async function testServer(browser:Browser) {
    if(process.env.STUDIO_INTEGRATION) {
        const {withApi}=await import('./api.test.ts')
        await withApi(api=>exercise(browser,api))
    } else await exercise(browser)
}
async function exercise(browser:Browser,api?:TestApi) {
    const body=api?await landing():mock
    const handle=fixture()
    const errors:Error[]=[]
    const account={user:'a'}
    const headers=(user:string)=>({Authorization:'Bearer '+api!.jwt(user),'Content-Type':'application/json'})
    const code=api?(await (await fetch(api.base+'/api/me',{headers:headers('a')})).json()).code:'a'
    const original={id:'old id',title:'Imported',mode:'collect',difficulty:'Easy',theme:'Ocean',runs:1,best:2,updated:1}
    const key='hoprift.studio.v1.'+code
    async function profile(identity:{user:string},seed=false) {
        const page=await browser.newPage()
        page.setDefaultTimeout(9000)
        page.on('pageerror',e=>errors.push(e))
        await page.route(platform+'/**',async route=>{
            const req=route.request()
            const url=new URL(req.url())
            const user=identity.user
            if(url.pathname==='/account-bridge.html') return route.fulfill({contentType:'text/html',body})
            if(url.pathname.endsWith('/token')) return route.fulfill({json:{token:api?api.jwt(user):'test'}})
            if(api) {
                const response=await fetch(api.base+url.pathname+url.search,{method:req.method(),
                    headers:{authorization:req.headers().authorization,'content-type':'application/json'},body:req.postData()})
                return route.fulfill({status:response.status,body:await response.text(),contentType:'application/json'})
            }
            if(url.pathname==='/api/me') return route.fulfill({json:{code:user,name:user,credits:0,plan:'Free'}})
            const json=await handle(user,JSON.parse(req.postData()!))
            return typeof json==='number'?route.fulfill({status:json}):route.fulfill({json})
        })
        if(seed) await page.addInitScript(({key,original})=>{
            if(window===parent && !localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify([original]))
        },{key,original})
        await page.goto(studio)
        return page
    }
    const a=await profile(account,true)
    const click=(page:Page,name:string)=>page.getByRole('button',{name}).first().click()
    await a.getByText('Projects (0)').waitFor()
    assert.equal(await a.getByText(/Import local games/).count(),0)
    assert.deepEqual(await a.evaluate(key=>JSON.parse(localStorage[key]),key),[original])
    await a.getByRole('button',{name:'Multiplayer',exact:true}).click()
    await a.locator('#idea').fill('Collect stars')
    await click(a,'Create game')
    await click(a,'Back to projects')
    const requestId=crypto.randomUUID()
    if(api) {
        const response=await fetch(api.base+path,{method:'POST',headers:headers('a'),
            body:JSON.stringify({requestId,project:switchback})})
        assert.ok(response.ok, String(response.status))
    } else await handle('a',{action:'create',requestId,payload:{project:switchback}})
    await a.reload()
    await a.locator('.tile').filter({hasText:'Multiplayer'}).waitFor()
    await a.locator('nav').getByRole('button',{name:'Switchback'}).click()
    await a.locator('.workspace').waitFor()
    const url=a.url()
    const b=await profile({user:'a'})
    await b.goto(url)
    await b.locator('.session[data-version="1"]').waitFor()
    await a.locator('#idea').fill('90 seconds')
    await a.locator('#idea').press('Enter')
    await a.locator('.session[data-version="2"]').waitFor()
    await click(b,'Settings')
    await b.getByLabel('Project name').fill('Lost update')
    await click(b,'Save changes')
    await b.getByText(/Project conflict/).waitFor()
    await b.reload()
    await b.locator('.play-preview[data-seconds="90"]').waitFor()
    await openSavedHistory(b)
    await click(b,'Restore version 1')
    await b.locator('.session[data-version="3"]').waitFor()
    await b.locator('.play-preview[data-seconds="60"]').waitFor()
    if(api) {
        const target=api.base+path+'/'+url.split('/').pop()
        const {project}=await (await fetch(target,{headers:headers('a')})).json()
        assert.equal((await fetch(target,{headers:headers('b')})).status,404)
        for(const change of [{spawn:'missing'},{pin:{...project.definition.pin,manifestHash:'0'.repeat(64)}}]) {
            const invalid={...project,definition:{...project.definition,...change}}
            const res=await fetch(target,{method:'PUT',headers:headers('a'),
                body:JSON.stringify({requestId:crypto.randomUUID(),baseVersion:3,project:invalid})})
            assert.equal(res.status,400)
        }
        assert.deepEqual((await (await fetch(target,{headers:headers('a')})).json()).project,project)
    }
    await duplicateFromLibrary(b)
    await b.waitForURL(u=>u.href!==url)
    await b.locator('.project-title h1').filter({hasText:'(copy)'}).waitFor()
    await click(b,'Settings')
    await click(b,'Delete project')
    await b.getByRole('dialog').getByText('Delete',{exact:true}).click()
    await b.getByText('Projects (2)').waitFor()
    account.user='b'
    await a.frame({url:platform+'/account-bridge.html'})!.evaluate(()=>new BroadcastChannel('hoprift.account').postMessage('sync'))
    await a.getByText('Projects (0)').waitFor()
    assert.equal(await a.locator('iframe[title="Kern preview"]').count(),0)
    if (api) {
        await click(b,'All games')
        const source=b.locator('article').filter({hasText:'Switchback'}).filter({hasText:'Duplicate'})
        await source.getByText('Publish v3').click()
        await source.getByText('Published v3').waitFor()
        await click(a,'All games')
        const community=a.locator('article').filter({hasText:'Switchback · 60s'})
        await community.getByText('Copy to my projects').click()
        await a.locator('.session[data-version="1"]').waitFor()
        await source.getByText('Unpublish').click()
        await source.getByText('Publish v3').waitFor()
        await a.reload()
        await a.locator('.play-preview[data-seconds="60"]').waitFor()
        const copies=await (await fetch(api.base+path,{headers:headers('b')})).json()
        assert.equal(copies.projects.length,1)
        assert.deepEqual(copies.projects[0].chat,[])
        assert.notEqual(copies.projects[0].id,switchback.id)
    }
    assert.deepEqual(errors,[])
    console.log(api?'Landing + Rust API + PostgreSQL passed':'Account adapter fixture passed')
}
