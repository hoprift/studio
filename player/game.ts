import {init} from '@kern/runtime'
import wasm from '@kern/runtime/wasm?url'
import {createCreatorGame} from '../vendor/hoprift-sdk/game.ts'
import {rules,type Definition} from './definition'

export async function mount(id:string,def:Definition,signal:AbortSignal,
    send:(type:string,score?:number)=>void, fail:()=>void,files?:Record<string,string>,onRender?:(url:string)=>void) {
    signal.throwIfAborted()
    // Project intent never grants room access. This runtime simulates one local player.
    const sdk=createCreatorGame({
        id,version:String(def.pin.world.revision),playerMode:'singleplayer',maxPlayers:1,minSdk:'1.6.0',permissions:['storage']
    })
    signal.addEventListener('abort',()=>sdk.dispose(),{once:true})
    const result=sdk.saveSlot!({key:'score',version:1,defaults:0})
    // Archived rounds keep their original runtime and replay semantics.
    const legacy=def.kern==='0.21.0'
    const binary=legacy?(await import('@kern/legacy-marker/wasm?url')).default:wasm
    const boot=legacy?(await import('@kern/legacy-marker')).init:init
    const bytes=await fetch(binary,{signal,credentials:'omit'})
    if (!bytes.ok) throw Error('Kern unavailable')
    const kern=await boot(await bytes.arrayBuffer())
    if (kern.version!==def.kern) throw Error('Wrong Kern version')
    const assets=new Map<string,Uint8Array<ArrayBuffer>>()
    if(files)for(const [name,data] of Object.entries(files))assets.set(name,Uint8Array.from(atob(data),c=>c.charCodeAt(0)))
    const world=await kern.loadForma('/course/',def.pin,{spawnId:def.spawn,signal,
        fetch:url=>files ? Promise.resolve(new Response(assets.get(String(url).slice('/course/'.length))??null,
             {status:assets.has(String(url).slice('/course/'.length))?200:404})) :fetch(url,{signal,credentials:'omit',redirect:'error'})})
    signal.throwIfAborted()
    const profile=world.layout.profile!
    const gates=def.goals.map(id=>profile.markers.find(m=>m.id===id && m.kind==='goal')!)
    const markerRound=rules(def)
    const game=kern.open({scene:'forma',world,tickRate:60,markerRound})
    const canvas=document.querySelector('canvas')!
    const hud=document.querySelector('output')!
    const play=document.querySelector<HTMLButtonElement>('#play')!
    let frame=0, previous=0, angle=0
    const keys=new Set<string>()
    signal.addEventListener('abort',()=>{
        cancelAnimationFrame(frame)
        keys.clear()
        game.dispose()
        canvas.width=canvas.height=0
    },{once:true})
    const island=files && profile.terrain?
        await (await import('./island-view')).islandView(canvas,assets,profile.terrain,gates.map(g=>g.position),signal,markerRound.ordered):null
    signal.throwIfAborted()
    const c=island?null!:canvas.getContext('2d')!
    if(!island)c.setTransform(20,0,0,20,600,320)
    function box(x:number,z:number,w:number,h:number,color:string,r=.25) {
        c.fillStyle=color
        c.beginPath()
        c.roundRect(x-w/2,z-h/2,w,h,r)
        c.fill()
    }
    function draw() {
        const state=game.round!
        hud.textContent=(state.phase==='won'?'You won! · ':state.phase==='timeout'?'Time up · ':'')+
            Math.ceil((markerRound.limitTicks-state.elapsed)/game.tickRate)+'s · '+state.score+' / '+markerRound.targetPoints
        if(island){island(game.actorPosition(),angle,state.score,state.maskLow);return}
        box(0,0,60,32,'#252141',0)
        for(let x=-28;x<28;x+=2) for(let z=-14;z<14;z+=2) box(x,z,.13,.13,'#635a84')
        for(const wall of profile.colliders) {
            if(wall.trigger || !wall.c || !wall.s || wall.c[1]<0) continue
            const [x,,z]=wall.c,[w,,h]=wall.s
            box(x,z,w,h,'#7164b7')
            box(x,z-.22,w,h-.5,'#ada0ef')
        }
        gates.forEach(({position:[x,,z],size},i)=>{
            const [w,,h]=size!
            const color=i<state.score?'#75efd1':i===state.score?'#ffda78':'#ddd5ff'
            box(x,z,w,h,color+'35')
            for(const sign of [-1,1]) box(x,z+sign*h/2,w,.55,color)
            c.fillStyle=color
            c.font='bold 2px system-ui'
            c.textAlign='center'
            c.fillText(String(i+1),x,z-4.4)
        })
        const [x,,z]=game.actorPosition()
        c.save()
        c.translate(x,z)
        c.rotate(angle)
        box(0,0,3.8,2.1,'#100e21')
        box(0,0,3.6,1.8,'#ff836e')
        box(.45,0,.7,1.5,'#252141')
        box(1.55,0,.3,1.4,'#fff6b8')
        c.restore()
    }
    const arrows=['ArrowLeft','ArrowRight','ArrowDown','ArrowUp']
    function steer(e:KeyboardEvent) {
        if (!arrows.includes(e.key)) return
        e.preventDefault()
        if(e.type==='keydown') keys.add(e.key)
        else keys.delete(e.key)
    }
    window.addEventListener('keydown',steer,{signal})
    window.addEventListener('keyup',steer,{signal})
    window.addEventListener('blur',()=>keys.clear(),{signal})
    function step(now:number) {
        try {
            const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b))
            const snap=game.frame(Math.max(0,Math.min(.1,(now-previous)/1000)),
                {x:axis('ArrowLeft','ArrowRight'),y:axis('ArrowUp','ArrowDown'),actions:0})
            previous=now
            const offset=snap.ids.indexOf(game.actor)*snap.stride
            if(offset>=0) angle=Math.PI/2-2*Math.atan2(snap.data[offset+4],snap.data[offset+6])
            draw()
            const {phase,score}=game.round!
            if(phase==='running') frame=requestAnimationFrame(step)
            else {
                result.write(score)
                sdk.lifecycle.report('end')
                send('player.finish',score)
                document.querySelector('footer')!.textContent='Restart preview to race again'
            }
        } catch { fail() }
    }
    draw()
    // Capture WebGL in the same task as the first draw.
    try { onRender?.(canvas.toDataURL('image/jpeg',.9)) } catch { /* Optional thumbnail */ }
    sdk.lifecycle.report('ready')
    play.disabled=false
    play.addEventListener('click',()=>{
        play.remove()
        arrows.forEach((key,i)=>{
            const button=document.createElement('button')
            button.textContent=['←','→','↓','↑'][i]
            button.ariaLabel=key
            button.addEventListener('pointerdown',e=>{
                button.setPointerCapture(e.pointerId)
                keys.add(key)
            },{signal})
            button.addEventListener('lostpointercapture',()=>keys.delete(key),{signal})
            document.querySelector('footer')!.append(button)
        })
        game.start()
        sdk.lifecycle.report('start')
        send('player.start')
        previous=performance.now()
        frame=requestAnimationFrame(step)
    },{signal,once:true})
    // Redraw without advancing the simulation. WebGL can discard the buffer
    // between frames, including while waiting for Play or after the race.
    return () => {
        signal.throwIfAborted()
        draw()
        const shot=document.createElement('canvas')
        shot.width=canvas.width
        shot.height=canvas.height
        const ctx=shot.getContext('2d')!
        ctx.drawImage(canvas,0,0)
        ctx.font='bold '+Math.round(shot.width*.04)+'px system-ui'
        ctx.textAlign='center'
        ctx.textBaseline='top'
        ctx.fillStyle='#fff'
        ctx.shadowBlur=6
        ctx.shadowColor='#161519'
        ctx.fillText(hud.textContent ?? '',shot.width/2,shot.height*.1)
        return shot.toDataURL('image/jpeg',.9)
    }
}
