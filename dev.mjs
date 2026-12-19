import {islandPlugin} from './island-plugin.mjs'
import {createServer} from 'vite'

export async function serve(studioPort=5194,playerPort=5195) {
    const player=await createServer({configFile:'player.config.ts',server:{port:playerPort},
        define:{'import.meta.env.LOCAL_STUDIO':JSON.stringify('http://127.0.0.1:'+studioPort)}})
    const studio=await createServer({plugins:[islandPlugin(studioPort)],server:{port:studioPort},
        define:{'import.meta.env.LOCAL_PLAYER':JSON.stringify('http://localhost:'+playerPort)}})
    await player.listen()
    await studio.listen()
    studio.printUrls()
    return {close:()=>Promise.all([studio.close(),player.close()])}
}
if(import.meta.main) {
    if(process.argv.includes('--island')) await serve(5394,5395)
    else await serve()
}
