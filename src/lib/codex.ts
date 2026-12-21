import type {Project, Turn} from './model'

export const codexHost=location.hostname==='studio.hoprift.com'
export const playerOrigin='https://preview.hoprift.com'
export const playerURL=playerOrigin+'/sandbox-player/generated'
const prefix='hoprift-plan/1\n'
type Plan={catalog:string,arena:{title:string,seconds:number,mode:string}}
function readPlan(source?:string):Plan|undefined {
    if(source?.startsWith(prefix))return JSON.parse(source.slice(prefix.length))
}
export function payload(source:string,playerMode:Project['playerMode'],preflight=false){
    const plan=readPlan(source)
    if(plan)return {preflight,models:{},definition:{plan,runtime:'hoprift-plan/1',playerMode}}
    return {preflight,models:{},definition:{source,runtime:'hoprift-js/2',playerMode}}
}

type Response={plan?:Plan,tokens?:number,connected?:boolean,failed?:boolean,userCode?:string,verificationUrl?:string,source?:string,reply?:string}
export async function codex(action:string,params:object={},signal?:AbortSignal):Promise<Response>{
    const result=await fetch('/sandbox/codex',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),signal})
    if(result.status===409)throw Error('The saved project changed. Reload before editing.')
    if(result.status===422){
        const {issue}=await result.json()
        throw Error(issue?.code==='unsupported_prompt'?'This game needs a Kern feature not available in Studio yet.':`Kern could not use this change (${issue?.field??issue?.code??'plan'}). Your project is unchanged.`)
    }
    if(!result.ok)throw Error(result.status===403?'Sign in to Hoprift again.':'Codex could not complete this request. Check the connection and your usage limits.')
    return result.json()
}

function testGame(source:string,mode:Project['playerMode'],signal:AbortSignal){
    signal.throwIfAborted()
    return new Promise<void>((resolve,reject)=>{
        const frame=document.createElement('iframe')
        frame.hidden=true
        frame.setAttribute('sandbox','allow-scripts allow-same-origin')
        frame.src=playerURL
        const timeout=setTimeout(fail,30000)
        function finish(){
            clearTimeout(timeout)
            window.removeEventListener('message',receive)
            signal.removeEventListener('abort',fail)
            frame.remove()
        }
        function fail(){finish();reject(Error('The game failed its browser test. Retry the build or adjust your prompt.'))}
        function receive(e:MessageEvent){
            if(e.origin!==playerOrigin||e.source!==frame.contentWindow)return
            if(e.data==='load')frame.contentWindow?.postMessage(payload(source,mode,true),playerOrigin)
            if(e.data==='failed')fail()
            if(e.data==='ready'){finish();resolve()}
        }
        window.addEventListener('message',receive)
        signal.addEventListener('abort',fail,{once:true})
        document.body.append(frame)
    })
}

export async function generate(p:Project,turn:Turn,history:Turn[],context:string,step:(s:string)=>void,signal:AbortSignal){
    const ask=turn.mode==='ask'
    if(!ask&&p.definition)throw Error('Use Local for Forma world edits. Codex can answer questions about this project.')
    step(ask?'Ask Codex':'Build with Codex')
    const {title,playerMode,mode,difficulty,theme}=p
    const previous=readPlan(p.codexSource)
    const structured=!p.definition&&(!p.codexSource||previous)
    const result=structured?await codex(ask?'ask':'plan',ask?{
        prompt:turn.prompt,project:{title,playerMode,arena:previous?.arena}
     }:{prompt:turn.prompt,previous,images:turn.images,projectId:p.id,baseVersion:p.version},signal):await codex(ask?'ask':'build',{
        prompt:turn.prompt,projectId:p.id,baseVersion:p.version,previous:p.codexSource,context:context.slice(0,2000),
        project:{title,playerMode,mode,difficulty,theme,game:p.definition?.game},
        history:history.slice(-6).map(t=>[t.prompt.slice(0,1000),t.reply.slice(0,1000)]),
        images:turn.images
    },signal)
    signal.throwIfAborted()
    if(typeof result.tokens==='number')turn.tokens=result.tokens
    if(ask){
        if(!result.reply)throw Error('Codex returned no answer.')
        turn.reply=result.reply
        return p
    }
    if(structured){
        if(!result.plan)throw Error('Missing validated Kern plan.')
        const source=prefix+JSON.stringify(result.plan)
        step('Check Kern playability and preview')
        await testGame(source,p.playerMode,signal)
        turn.reply=`${result.plan.arena.title} · ${result.plan.arena.seconds}s · Kern playtest passed.`
        return {...p,title:previous&&previous.arena.title===result.plan.arena.title?p.title:result.plan.arena.title.slice(0,48),codexSource:source,updated:Date.now()}
    }
    if(!result.source)throw Error('Codex returned no game.')
    step('Test 120 frames in the browser')
    await testGame(result.source,p.playerMode,signal)
    turn.reply='The game passed the browser test. Press Start in Live preview to play.'
    return {...p,codexSource:result.source,updated:Date.now()}
}
