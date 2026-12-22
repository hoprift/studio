import { validDefinition,packaged } from './definition'

const studio = import.meta.env.BUILD_STUDIO_ORIGIN || (import.meta.env.DEV ? (import.meta.env.LOCAL_STUDIO || 'http://127.0.0.1:5194') : 'https://studio.hoprift.ahsmus.com')
const controller = new AbortController()
function send(type:string,score?:number) {
    parent.postMessage(score===undefined ? {type} : {type,score},studio)
}
function fail() {
    controller.abort()
    document.body.innerHTML='<p role="alert">Preview unavailable. Check Kern, the Game SDK and the verified Forma package.</p>'
    send('player.error')
}
let started=false
let capture:(()=>string)|undefined
window.addEventListener('message',async event=>{
    if (parent===window || event.source!==parent || event.origin!==studio || controller.signal.aborted) return
    const data=event.data
    if (started) {
        if (capture && data?.type==='player.capture' && Object.keys(data).length===1) {
            try { parent.postMessage({type:'player.screenshot',url:capture()},studio) }
            catch { send('player.captureFailed') }
        }
        return
    }
    if (data?.type!=='player.open' || Object.keys(data).length!==(packaged(data.definition)?4:3) ||
        typeof data.projectId!=='string' || !data.projectId.trim() || !validDefinition(data.definition)) return
    started=true
    try {
        const {mount}=await import('./game')
        capture=await mount(data.projectId,data.definition,controller.signal,send,fail,data.files,url=>{
            parent.postMessage({type:'player.render',url},studio)
        })
        if (!controller.signal.aborted) send('player.ready')
    } catch (error) { if (!controller.signal.aborted) { console.error(error);fail() } }
})
window.addEventListener('pagehide',()=>controller.abort(),{once:true})
