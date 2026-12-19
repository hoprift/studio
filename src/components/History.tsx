import {isIsland,isWorld,packaged} from '../../player/definition'
import {getRender,saveRender} from '../lib/studioData'
import {versionChanges} from '../lib/versionChanges'
import {Preview} from './Preview'
import type { Store } from '../lib/store'
import { useRef,useState,useEffect } from 'react'
import { revise, versionLimit, versionsOf, type Project,type Version } from '../lib/model'
import './history.css'

const format = new Intl.DateTimeFormat('en', {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})

type Entry={store:Store,project:Project,version:Version}

function Thumbnail({store,project,version}:Entry) {
    const [url,setUrl]=useState<string>()
    useEffect(()=>{
        let live=true
        function load() {
            getRender(store,project,version.number).then(value=>{if(live && value) setUrl(value)}).catch(()=>{})
        }
        load()
        window.addEventListener('studio-render',load)
        return ()=>{live=false;window.removeEventListener('studio-render',load)}
    },[store,project,version.number])
    return url ? <img className="version-thumbnail" alt={'Preview of version '+version.number} src={url}/> : null
}

function Playtest({project,version,store,close}:Entry & {close:()=>void}) {
    const modal=useRef<HTMLDialogElement>(null)
    useEffect(()=>{modal.current?.showModal()},[])
    return <dialog ref={modal} className="version-playtest" aria-label={'Play version '+version.number} onClose={close}>
        <div className="version-meta">
            <b>v{version.number}</b>
            <span>Playtest only · Scores won’t be saved</span>
            <button type="button" onClick={()=>modal.current?.close()}>Close</button>
        </div>
        <Preview project={{...project,...version.config}} account={store.remote?store.code:undefined}
            onChange={async()=>false} onRender={url=>void saveRender(store,project,url,version.number).catch(()=>{})}/>
    </dialog>
}

export function History({store,project,onChange,onDuplicate}:{
    store:Store,project:Project,onChange:(next:Project,restore?:number)=>Promise<boolean>,
    onDuplicate:(version:Version)=>Promise<boolean>
}) {
    const [remote,setRemote]=useState<Version[]>([])
    const [error,setError]=useState('')
    const [retry,setRetry]=useState(0)
    const [playing,setPlaying]=useState<Version>()
    const [pending,setPending]=useState(false)
    useEffect(()=>{
        let live=true
        if(store.remote) store.versions(project).then(list=>{
            if(live) setRemote(list)
        },e=>{if(live) setError(e.message)})
        return ()=>{live=false}
    },[store,project,retry])
    const versions=store.remote ? remote : versionsOf(project)
    const list = useRef<HTMLOListElement>(null)
    if(error) return <p role="alert">{error} <button className="back" onClick={()=>{setError('');setRetry(n=>n+1)}}>Retry</button></p>
    if(!versions.length || (store.remote && versions[0].number!==project.version))
        return <p>{versions.length && versions[0].number>project.version! ? 'Project changed. Reload Studio.' : 'Loading versions…'}</p>
    return <section className="version-history" aria-label="Version history">
        <p>{store.remote?'Account history.':`Keep the last ${versionLimit} versions in this browser.`} Restoring creates a new version and keeps your chat and scores.</p>
        <ol ref={list} aria-label="Saved versions" tabIndex={0}>
            {versions.map((version,index) => {
                const {number,label,saved,config}=version
                const prior=versions[index+1]
                const changes=prior && versionChanges(prior.config,config)
                const same=!versionChanges(project,config).length
                const restoreFirst=store.remote && !same && packaged(config.definition)
                return <li key={number} aria-current={index === 0 ? 'true' : undefined}>
                    <div className="version-meta">
                        <b>v{number}</b>
                        <span>{format.format(saved)}</span>
                        {!index ? <strong>Current</strong> : same && <span>Identical</span>}
                    </div>
                    <Thumbnail store={store} project={project} version={version}/>
                    <h3>{config.title}</h3>
                    <div>{isWorld(config.definition)?config.definition.layout.name+' · World r'+config.definition.pin.world.revision:isIsland(config.definition)?`Marea r${config.definition.pin.world.revision} · ${config.definition.seconds}s`:config.definition ? `Switchback · ${config.definition.seconds}s` : `${config.theme} · ${config.mode} · ${config.difficulty}`}</div>
                    {label!=='Saved project' && <small>{label}</small>}
                    {prior && <div className="version-changes">
                        <small>Changes from v{prior.number}</small>
                        {changes.length ? changes.map(change=><div key={change}>{change}</div>) : 'No gameplay changes'}
                    </div>}
                    <div className="version-actions">
                        <button aria-label={'Play version '+number} onClick={()=>setPlaying(version)}>Play</button>
                        {!restoreFirst && <button aria-label={'Duplicate version '+number} disabled={pending} onClick={async()=>{
                            setPending(true)
                            try {await onDuplicate(version)} finally {setPending(false)}
                        }}>Duplicate</button>}
                        {index>0 && !same && <button disabled={pending} aria-label={'Restore version '+number} onClick={async()=>{
                            setPending(true)
                            try {
                                if (await onChange(revise(project,config,'Restored from v'+number),number) && list.current) {
                                    list.current.scrollTop=0
                                    list.current.focus({preventScroll:true})
                                }
                            } finally {setPending(false)}
                        }}>Restore</button>}
                    </div>
                    {restoreFirst && <small>Restore this world first to duplicate it.</small>}
                </li>
            })}
        </ol>
        <span className="version-announcement" role="status">Current version {versions[0].number}</span>
        {playing && <Playtest store={store} project={project} version={playing} close={()=>setPlaying(undefined)}/>}
    </section>
}
