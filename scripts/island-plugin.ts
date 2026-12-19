import type {Plugin} from 'vite'
import {createRequire} from 'node:module'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

async function openForma():Promise<(request:unknown)=>Promise<unknown>>{
    const require=createRequire(new URL('../../agent-threejs-os/package.json',import.meta.url))
    const {tsImport}=await import(pathToFileURL(require.resolve('tsx/esm/api')).href)
    const {localIslands}=await tsImport('../../agent-threejs-os/tools/studio-local.ts',import.meta.url)
    return localIslands(process.env.STUDIO_FORMA_DATA || join(homedir(),'.hoprift-studio','forma'))
}

// Local development only. No account bridge or arbitrary Forma operation is exposed here.
export function islandPlugin(port:number):Plugin{
    let handler:ReturnType<typeof openForma>|undefined
    return {name:'local-island',configureServer(server){
        server.middlewares.use('/__studio/island',async(req,res)=>{
            res.setHeader('content-type','application/json')
            res.setHeader('cache-control','no-store')
            if(req.method!=='POST'||req.headers.host!=='127.0.0.1:'+port||
                req.headers.origin!=='http://127.0.0.1:'+port||req.headers['content-type']!=='application/json'){
                res.writeHead(403).end('{}')
                return
            }
            try{
                let body=''
                for await(const part of req){
                    body+=part
                    if(body.length>32768)throw Error('Request too large')
                }
                handler??=openForma()
                const run=await handler
                res.end(JSON.stringify(await run(JSON.parse(body))))
            }catch(e){
                const message=e instanceof Error?e.message:String(e)
                const conflict=message==='World version conflict'
                console.error('Island preview:',message)
                res.writeHead(conflict?409:400).end(JSON.stringify({error:conflict?'Island changed. Reload before editing.':'Forma could not apply that request. Try a supported prompt or check the Studio terminal.'}))
            }
        })
    }}
}
