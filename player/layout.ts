export const palette = {
    fir:'Pine', oak:'Oak', sakura:'Cherry', palm:'Palm', house:'House', stall:'Market',
    bench:'Bench', lamp:'Lamp', crate:'Crate', fence:'Fence', pot:'Planter', rail:'Rail',
    stand:'Stand', umbrella:'Parasol', fountain:'Fountain', wall:'Wall'
}
export type Kind=keyof typeof palette
export type Point={x:number,z:number}
export type Asset={id:string,revision:number,name:string}
export type Entry=Asset & {category:string,tags:string[]}
export type Item=Point & {kind:Kind|'asset',asset?:Asset,scale:number,angle:number,solid:boolean}
export type Stroke=Point & {radius:number,height:number}
export type Route={kind:'asphalt'|'dirt'|'footpath'|'cobble',width:number,points:Point[]}
export type Layout={name:string,ground:'Snow'|'Grass'|'Sand',road:boolean,markers:Point[],items:Item[],
    width?:number,depth?:number,strokes?:Stroke[],water?:number,paths?:Route[],ordered?:boolean,target?:number}
export function spaced(markers:Point[]){
    return markers.every((m,i)=>markers.slice(0,i).every(p=>Math.hypot(m.x-p.x,m.z-p.z)>=4))
}

const range=(n:number,min:number,max:number)=>Number.isFinite(n)&&n>=min&&n<=max
export function validLayout(v:Layout){
    if(!v||typeof v!=='object')return false
    const {width=60,depth=36,paths=[],strokes=[],markers,items}=v
    const point=(p:Point)=>p&&range(p.x,2-width/2,width/2-2)&&range(p.z,2-depth/2,depth/2-2)
    return Object.keys(v).every(k=>['name','ground','road','width','depth','markers','items','paths','strokes','ordered','water','target'].includes(k))&&
        typeof v.name==='string' && !!v.name.trim() && v.name.length<=48 && ['Snow','Grass','Sand'].includes(v.ground) && typeof v.road==='boolean' &&
        Number.isInteger(width)&&range(width,24,120)&&Number.isInteger(depth)&&range(depth,20,96)&&
        (v.water===undefined||range(v.water,-8,6))&&(v.ordered===undefined||typeof v.ordered==='boolean')&&
        Array.isArray(markers)&&markers.length>=2&&markers.length<=13&&markers.every(p=>point(p)&&Object.keys(p).length===2)&&spaced(markers)&&
        (v.target===undefined||Number.isInteger(v.target)&&range(v.target,1,markers.length-1))&&
        Array.isArray(strokes)&&strokes.length<=128&&strokes.every(b=>point(b)&&range(b.radius,1,22)&&range(b.height,-10,10))&&
        Array.isArray(paths)&&paths.length<=12&&paths.every(r=>r&&['asphalt','footpath','dirt','cobble'].includes(r.kind)&&range(r.width,1,10)&&
            Array.isArray(r.points)&&range(r.points.length,2,64)&&r.points.every((p,i)=>point(p)&&(!i||Math.hypot(p.x-r.points[i-1].x,p.z-r.points[i-1].z)>=.5)))&&
        Array.isArray(items)&&items.length<=96&&items.every(p=>point(p)&&typeof p.kind==='string'&&
            (p.kind==='asset'?p.asset&&/^[a-f0-9-]{36}$/.test(p.asset.id)&&Number.isSafeInteger(p.asset.revision)&&p.asset.revision>0&&typeof p.asset.name==='string':
            Object.hasOwn(palette,p.kind)&&!p.asset)&&Number.isInteger(p.angle)&&range(p.angle,0,359)&&typeof p.solid==='boolean'&&range(p.scale,.3,2))
}
