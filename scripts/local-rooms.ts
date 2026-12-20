import {randomUUID} from 'node:crypto'
import {WebSocketServer,type WebSocket} from 'ws'
import type {Plugin} from 'vite'
import * as Kern from '@kern/runtime'
import {createGameRoom} from '../vendor/hoprift-controls/rooms.js'
import {floor,roomRules,roundSettings} from '../src/drops.ts'

function hostRoom(query:URLSearchParams) {
    const {speed,collect}=roundSettings(query)
    const room=randomUUID()
    const seats=new Map<string,string>([[randomUUID(),'Coral'],[randomUUID(),'Mint']])
    const positions=new Map([['Coral',200],['Mint',440]])
    const drops=new Map<string,{x:number,y:number}>()
    let next=1
    const game=createGameRoom<WebSocket>(Kern,roomRules,{
        room, authorize:socket=>seats.get(socket.protocol),
        simulate({tick,inputs}){
            const entities:Record<string,{position:[number,number,number]}>={}
            const awards:Record<string,number>={}
            for(const [id,input] of Object.entries(inputs)){
                const x=Math.max(26,Math.min(614,positions.get(id)!+input.x*435/60))
                positions.set(id,x)
                entities[id]={position:[x,floor,0]}
            }
            if(tick>=next){
                drops.set('drop'+tick,{x:25+Math.random()*590,y:-16})
                next=tick+Math.round((collect?130:102)*60/speed)
            }
            for(const [name,item] of drops){
                item.y+=speed/60
                if(item.y>=floor){
                    for(const id of Object.keys(inputs)){
                        if((Math.abs(positions.get(id)!-item.x)<33)===collect)awards[id]=1
                    }
                    drops.delete(name)
                }else entities[name]={position:[item.x,item.y,0]}
            }
            return {entities,awards}
        },
    })
    return {game,room,seats}
}

// The dev server issues two scoped seat capabilities. Never accept executable
// project data, player identities, score updates or cloud tickets here.
export function localRooms(port:number):Plugin {
    const origin='http://127.0.0.1:'+port
    return {name:'studio-local-rooms',configureServer(server){
        const rooms=new Map<string,ReturnType<typeof hostRoom>&{expiry:number}>()
        const ws=new WebSocketServer({noServer:true,maxPayload:512})
        server.middlewares.use((req,res,next)=>{
            if(req.url?.split('?')[0]!=='/local-rooms')return next()
            res.setHeader('Cache-Control','no-store')
            if(req.method!=='POST'||req.headers.origin!==origin||'http://'+req.headers.host!==origin||req.headers['x-studio-mode']!=='multiplayer'){
                res.writeHead(403).end();return
            }
            if(rooms.size>=12){res.writeHead(429).end();return}
            try{
                const match=hostRoom(new URL(req.url,origin).searchParams)
                rooms.set(match.room,{...match,expiry:Date.now()+180000})
                res.setHeader('Content-Type','application/json')
                res.end(JSON.stringify({room:match.room,tickets:[...match.seats.keys()]}))
            }catch{res.writeHead(400).end()}
        })
        server.httpServer!.on('upgrade',(req,socket,head)=>{
            if(!req.url?.startsWith('/local-rooms/'))return
            const match=rooms.get(req.url.slice('/local-rooms/'.length))
            if(!match||req.headers.origin!==origin||'http://'+req.headers.host!==origin||
                !match.seats.has(req.headers['sec-websocket-protocol']??''))return socket.destroy()
            ws.handleUpgrade(req,socket,head,connection=>{
                try{match.game.attach(connection)}catch{connection.close(1008)}
            })
        })
        const timer=setInterval(()=>{
            for(const [id,match] of rooms){
                if(match.expiry<=Date.now()){match.game.dispose();rooms.delete(id)}
                else match.game.step()
            }
        },1000/60)
        server.httpServer!.once('close',()=>{
            clearInterval(timer)
            for(const match of rooms.values())match.game.dispose()
            ws.close()
        })
    }}
}
