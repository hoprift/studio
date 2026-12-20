import * as Kern from '@kern/runtime'
import {joinGameRoom,mountRoomPanel} from '../vendor/hoprift-controls/rooms.js'
import {directionInput} from '../vendor/hoprift-controls/controls.js'
import {roomRules,roundSettings} from './drops'

const heading=document.querySelector('h1')!
async function preview(){
    const {colors,collect}=roundSettings(new URLSearchParams(location.search))
    const seat=new URLSearchParams(location.hash.slice(1))
    if(!location.hash){
        const res=await fetch('/local-rooms'+location.search,{method:'POST',headers:{'X-Studio-Mode':'multiplayer'}})
        if(!res.ok)throw Error('Room unavailable')
        const {room,tickets}=await res.json()
        seat.set('room',room)
        seat.set('ticket',tickets[0])
        seat.set('guest',tickets[1])
        history.replaceState(null,'','#'+seat)
    }
    const room=seat.get('room')!,ticket=seat.get('ticket')!
    if(!room||!ticket)throw Error('Missing local seat')
    const invite=document.querySelector<HTMLParagraphElement>('#invite')!
    const panel=document.querySelector<HTMLElement>('#panel')!
    const client=joinGameRoom(Kern,roomRules,{room,
        dial:()=>new Promise((resolve,reject)=>{
            const ws=new WebSocket('ws://'+location.host+'/local-rooms/'+room,ticket)
            ws.onopen=()=>resolve(ws)
            ws.onerror=()=>reject(Error('Room unavailable'))
        }),
        invite(){
            const guest=seat.get('guest')
            if(!guest)return
            invite.querySelector('a')!.href='#'+new URLSearchParams({room,ticket:guest})
            invite.hidden=false
        },
    })
    const unmount=mountRoomPanel(panel,client)
    if(!seat.has('guest'))panel.querySelectorAll('button')[1].hidden=true
    const controller=new AbortController()
    const input=directionInput(window,{signal:controller.signal,buttons:document.querySelector('footer')!,horizontal:true})
    heading.textContent=collect?'Catch the stars':'Dodge the spikes'
    document.querySelector('#info')!.textContent=(collect?'Catch a star':'Avoid a spike')+' for one point. First to 10 or highest score after 30 seconds wins. Move with ← →.'
    const ctx=document.querySelector('canvas')!.getContext('2d')!
    const gradient=ctx.createLinearGradient(0,0,0,340)
    gradient.addColorStop(0,colors[0])
    gradient.addColorStop(1,colors[1])
    let previous:number|undefined
    const stop=client.subscribe(()=>{
        const state=client.state
        const frame=client.sample()
        if(!frame||!state)return
        if(client.status!=='playing')previous=undefined
        else if(input.x!==previous){client.input({x:input.x,y:0});previous=input.x}
        ctx.fillStyle=gradient
        ctx.fillRect(0,0,640,340)
        ctx.textAlign='center'
        ctx.fillStyle='#181725'
        ctx.font='bold 20px system-ui'
        ctx.fillText('You · '+client.player+'   /   '+Math.ceil(30-state.tick/60)+'s',320,34)
        for(const [id,{position:[x,y]}] of Object.entries(frame)){
            if(id.startsWith('drop')){
                ctx.font='bold 36px system-ui'
                ctx.fillText(collect?'★':'▲',x,y+12)
            }else{
                ctx.fillStyle=id==='Mint'?'#65efd9':'#ff7960'
                ctx.lineWidth=3
                ctx.beginPath()
                ctx.roundRect(x-25,y-11,50,22,10)
                ctx.fill()
                ctx.stroke()
                ctx.font='bold 16px system-ui'
                ctx.fillStyle='#181725'
                ctx.fillText(id,x,y+(id==='Mint'?36:-20))
            }
        }
        if(state.phase==='ended')heading.textContent=state.winner?state.winner+' wins!':'Draw'
    })
    window.addEventListener('pagehide',()=>{
        stop();unmount();controller.abort();client.leave()
    },{once:true})
    await client.join()
}
preview().catch(()=>{heading.textContent='Room unavailable. Open a new local preview from Studio.'})
