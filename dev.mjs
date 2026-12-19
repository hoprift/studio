import {createServer} from 'vite'

export async function serve() {
    const player=await createServer({configFile:'player.config.ts'})
    const studio=await createServer()
    await player.listen()
    await studio.listen()
    studio.printUrls()
    return {close:()=>Promise.all([studio.close(),player.close()])}
}
if(import.meta.main) await serve()
