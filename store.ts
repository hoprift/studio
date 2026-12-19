import {parseProjects,readProjects,versionsOf,type Project,type Version} from './model'
import {request} from './session'

function remoteProject(value:unknown,id?:string) {
    const [p]=parseProjects(JSON.stringify([value]))
    if (!p.version || (id!==undefined && p.id!==id)) throw Error('Invalid project response')
    return p
}

export class Store {
    readonly key:string
    readonly code:string
    readonly remote:boolean
    constructor(code:string,remote:boolean) {
        this.code=code
        this.key='hoprift.studio.v1.'+code
        this.remote=remote
    }
    async list():Promise<Project[]> {
        if (!this.remote) return readProjects(this.key)
        const {projects}=await request(this.code,'list')
        if (!Array.isArray(projects)) throw Error('Invalid project list')
        return projects.map(p=>remoteProject(p))
    }
    async versions(p:Project):Promise<Version[]> {
        if (!this.remote) return versionsOf(p)
        const {versions}=await request(this.code,'versions',{id:p.id})
        if (!Array.isArray(versions) || !versions.length) throw Error('No versions available')
        return versions.map(({project,version,saved})=>{
            const config=remoteProject(project,p.id)
            if (version!==config.version || !Number.isFinite(saved)) throw Error('Invalid version')
            return {number:version,saved,config,label:'Saved project'}
        })
    }
    async save(action:'create'|'update'|'duplicate'|'restore'|'delete',p:Project,version?:number,receipt?:string) {
        // Normalize optional fields before crossing the JSON-only account bridge.
        const [project]=parseProjects(JSON.stringify([p]))
        const id=p.id
        const newId=crypto.randomUUID()
        if (!this.remote) {
            const all=readProjects(this.key)
            const rest=all.filter(item=>item.id!==id)
            if (action==='duplicate') {
                const {title,mode,difficulty,theme,definition}=project
                const copy={id:newId,title:title.slice(0,41)+' (copy)',mode,difficulty,theme,definition,
                    updated:Date.now(),runs:0,best:0,chat:[]}
                localStorage.setItem(this.key,JSON.stringify([copy,...all]))
                return copy
            }
            const next=action==='delete' ? rest : [project,...rest]
            localStorage.setItem(this.key,JSON.stringify(next))
            return project
        }
        delete project.versions
        const base={id,baseVersion:p.version}
        const payload={
            create:{project},update:{...base,project},duplicate:{...base,newId},
            restore:{...base,version},delete:base
        }[action]
        const data=await request(this.code,action,payload,receipt)
        if (action==='delete' && data.ok===true) return p
        return remoteProject(data.project,action==='duplicate' ? newId : id)
    }
    private receipt(id:string) {return this.key+'.import.'+encodeURIComponent(id)}
    candidates(projects:Project[]) {
        if (!this.remote) return []
        return readProjects(this.key).filter(p=>!projects.some(q=>q.id===p.id) &&
            localStorage.getItem(this.receipt(p.id))!=='done')
    }
    async importLocal(local:Project[]) {
        for(const p of local) {
            const key=this.receipt(p.id)
            const receipt=localStorage.getItem(key) ?? crypto.randomUUID()
            if (receipt==='done') continue
            localStorage.setItem(key,receipt)
            await this.save('create',p,undefined,receipt)
            localStorage.setItem(key,'done')
        }
    }
}
