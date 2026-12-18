export type GameConfig = {
    title: string
    mode: 'collect' | 'dodge'
    difficulty: 'Easy' | 'Normal' | 'Hard'
    theme: 'Sunset' | 'Ocean' | 'Forest'
}
export type Project = GameConfig & {
    id: string
    updated: number
    runs: number
    best: number
}
export type Profile = {code:string, name:string, credits:number, plan:string}

export function readProjects(key:string):Project[] {
    return parseProjects(localStorage.getItem(key) ?? '[]')
}

export function parseProjects(raw:string):Project[] {
    const list = JSON.parse(raw)
    if (!Array.isArray(list) || !list.every(p => p && typeof p.title === 'string' &&
        typeof p.id === 'string' && Number.isFinite(p.updated) && Number.isFinite(p.runs) &&
        Number.isFinite(p.best) && ['collect','dodge'].includes(p.mode) &&
        ['Easy','Normal','Hard'].includes(p.difficulty) && ['Sunset','Ocean','Forest'].includes(p.theme)))
        throw Error()
    return list
}
