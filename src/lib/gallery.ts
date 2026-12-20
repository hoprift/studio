import {useEffect, useState} from 'react'
import {request} from './session'
import {portableGame} from './remix'
import type {GameConfig, Project} from './model'

type Publication = {game:GameConfig, mine?:string, version:number}

async function gallery(account:string):Promise<Publication[]> {
    const {games}=await request(account,'gallery')
    if(!Array.isArray(games)) throw Error('Invalid gallery')
    return games.map(item=>{
        const game=portableGame(item)
        if(!game || !Number.isSafeInteger(item.version)) throw Error('Invalid published game')
        return {game,mine:item.mine,version:item.version}
    })
}

export function useGallery(account?:string) {
    const [items,setItems]=useState<Publication[]>()
    const [failure,setFailure]=useState('')
    const [saving,setSaving]=useState(false)
    const [revision,refresh]=useState(0)
    useEffect(()=>{
        if(!account) return
        let live=true
        setFailure('')
        gallery(account).then(result=>{if(live) setItems(result)},()=>{
            if(live) setFailure('Community games could not be loaded.')
        })
        return ()=>{live=false}
    },[account,revision])
    async function visibility(p:Project,published:boolean) {
        if(!account || saving) return
        setSaving(true)
        setFailure('')
        try {
            await request(account,'visibility',{id:p.id,baseVersion:p.version,published})
            setItems(await gallery(account))
        } catch {
            setFailure('Could not confirm visibility. Reload the page to check the published version.')
        } finally {setSaving(false)}
    }
    return {items,failure,saving,visibility,retry:()=>refresh(n=>n+1)}
}
