import type {Project, Turn} from './model'

export const codexHost=location.hostname==='studio.hoprift.com'
export const playerOrigin='https://preview.hoprift.com'
export const playerURL=playerOrigin+'/sandbox-player/generated'
export function payload(source:string,playerMode:Project['playerMode'],preflight=false){
    return {preflight,models:{},definition:{source,runtime:'hoprift-js/2',playerMode}}
}

type Response={connected?:boolean,plan?:string,failed?:boolean,userCode?:string,verificationUrl?:string,source?:string,reply?:string}
export async function codex(action:string,params:object={},signal?:AbortSignal):Promise<Response>{
    const result=await fetch('/sandbox/codex',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params}),signal})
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
    const result=await codex(ask?'ask':'build',{
        prompt:turn.prompt,previous:p.codexSource,context:context.slice(0,2000),
        project:{title,playerMode,mode,difficulty,theme,game:p.definition?.game},
        history:history.slice(-6).map(t=>[t.prompt.slice(0,1000),t.reply.slice(0,1000)]),
        images:turn.images
    },signal)
    signal.throwIfAborted()
    if(ask){
        if(!result.reply)throw Error('Codex returned no answer.')
        turn.reply=result.reply
        return p
    }
    if(!result.source)throw Error('Codex returned no game.')
    step('Test 120 frames in the browser')
    await testGame(result.source,p.playerMode,signal)
    turn.reply='The game passed the browser test. Press Start in Live preview to play.'
    return {...p,codexSource:result.source,updated:Date.now()}
}
