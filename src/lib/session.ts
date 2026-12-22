import type { Profile } from './model'
import { parseProjects } from './model'

export const platform = import.meta.env.BUILD_HOPRIFT_ORIGIN || (import.meta.env.DEV ? 'http://127.0.0.1:5189' : location.hostname==='studio.hoprift.com'?'https://hoprift.com':'https://hoprift.ahsmus.com')

type Action='gallery'|'visibility'|'list'|'get'|'create'|'update'|'duplicate'|'delete'|'versions'|'restore'|'island'
type ResponseData={games?:unknown,projects?:unknown,project?:unknown,versions?:unknown,ok?:boolean,files?:Record<string,string>}
type Pending={finish:(status:number,data:ResponseData|null)=>void}
const pending=new Map<string,Pending>()
let active:{code:string,frame:HTMLIFrameElement}|undefined

function disconnect() {
    active=undefined
    for(const request of pending.values()) request.finish(401,null)
}

export function request(code:string,action:Action,payload:object={},requestId:string=crypto.randomUUID()) {
    return new Promise<ResponseData>((resolve,reject)=>{
        const target=active?.frame.contentWindow
        if (!target || active?.code!==code || pending.has(requestId)) return reject(Error('Account unavailable'))
        const timer=setTimeout(()=>finish(0,null),40000)
        function finish(status:number,data:ResponseData|null) {
            clearTimeout(timer)
            pending.delete(requestId)
            if (Number.isInteger(status) && status>=200 && status<300 && data) resolve(data)
            else reject(Error(status===400&&Object.hasOwn((payload as {project?:object}).project??{},'forma')?'Forma could not apply that request. Try a supported world change.':status===409 ? 'Project conflict. Reload to see the latest saved version.' :
                status===401 ? 'Account changed. Reload Studio.' : 'Project request failed. Check your connection and reload.'))
        }
        pending.set(requestId,{finish})
        target.postMessage({type:'hoprift.studio.request',requestId,action,payload},platform)
    })
}

export function watchProfile(update:(value:Profile | null | 'error')=>void) {
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.title = 'Hoprift account'
    frame.src = platform + '/account-bridge.html'
    let timer:number
    function timeout() {
        clearTimeout(timer)
        timer = window.setTimeout(() => update('error'), 30000)
    }
    function refresh() {
        timeout()
        frame.contentWindow?.postMessage('hoprift.profile',platform)
    }
    function receive(event:MessageEvent) {
        if (event.origin !== platform || event.source !== frame.contentWindow) return
        if (event.data?.type==='hoprift.studio.response') {
            const {requestId,status,data}=event.data
            pending.get(requestId)?.finish(status,data)
            if (status===401) refresh()
            return
        }
        if (event.data?.type!=='hoprift.profile') return
        clearTimeout(timer)
        const {profile,legacy,studioApi} = event.data
        if (active?.code!==profile?.code || studioApi!==1) disconnect()
        if (profile === null) return update(null)
        if (!profile?.code || !Number.isFinite(profile.credits)) return update('error')
        if (typeof legacy === 'string') {
            const key = 'hoprift.studio.v1.' + profile.code
            try {
                if (localStorage.getItem(key) === null)
                    localStorage.setItem(key,JSON.stringify(parseProjects(legacy)))
            } catch {
                if(studioApi!==1) return update('error')
            }
        }
        if (studioApi===1) active={frame,code:profile.code}
        update({...profile,studioApi:studioApi===1 ? 1 : undefined})
    }
    timeout()
    window.addEventListener('message',receive)
    window.addEventListener('focus',refresh)
    frame.onload = refresh
    document.body.append(frame)
    return () => {
        clearTimeout(timer)
        window.removeEventListener('message',receive)
        window.removeEventListener('focus',refresh)
        disconnect()
        frame.remove()
    }
}
