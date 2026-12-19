import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

type Field={nx:number,nz:number,heights:Float32Array,cell:number,origin:readonly number[]}

// Kern has verified every file against the pinned Forma manifest before this view is created.
export async function islandView(canvas:HTMLCanvasElement,assets:Map<string,Uint8Array<ArrayBuffer>>,
    field:Field,gates:readonly (readonly number[])[], signal:AbortSignal,ordered=true){
    const loader=new GLTFLoader()
    const doc=JSON.parse(new TextDecoder().decode(assets.get('world.json')))
    const valley=doc.materials?.valley?.color
    const features=valley&&(doc.terrain.roads.length||doc.terrain.water.sea.enabled)
    const models=await Promise.all(['world.glb','props.glb',...(features?['terrain/features.glb']:[])].filter(name=>assets.has(name)).map(name=>loader.parseAsync(assets.get(name)!.buffer,'')))
    signal.throwIfAborted()
    const renderer=new T.WebGLRenderer({canvas,antialias:true})
    renderer.setSize(1200,640,false)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    const scene=new T.Scene()
    scene.background=new T.Color('#218da8')
    const camera=new T.OrthographicCamera(-32,32,17.067,-17.067,.1,180)
    const size=valley?Math.max(1,(doc.colliders[0].size[0]+5)/64,(doc.colliders[2].size[2]+6)/42):1
    camera.zoom=1/size
    camera.updateProjectionMatrix()
    camera.position.set(0,53,47)
    camera.lookAt(0,1,0)
    const sun=new T.DirectionalLight('#fff0d9',2.2)
    sun.position.set(-20,34,14)
    sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera,{left:-37*size,right:37*size,top:32*size,bottom:-32*size,near:.1,far:155})
    sun.shadow.normalBias=.035
    scene.add(sun,new T.HemisphereLight('#fffaff','#b5ada4',1.8))
    for(const {scene:model} of models){
        model.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
        scene.add(model)
    }
    const {nx,nz,cell,heights,origin}=field
    const ground=new T.PlaneGeometry((nx-1)*cell,(nz-1)*cell,nx-1,nz-1)
    ground.rotateX(-Math.PI/2)
    const colors=[]
    const sea=valley?-Infinity:doc.terrain.water.sea.level
    for(let i=0;i<heights.length;i++){
        const x=origin[0]+(i%nx)*cell,z=origin[1]+Math.floor(i/nx)*cell,y=heights[i]
        ground.attributes.position.setXYZ(i,x,Math.max(y,sea),z)
        const edge=Math.hypot(x/29,z/14.5)
        const color=new T.Color(valley || (y<sea ? (y>sea-.6?'#97e4d8':y>-3.6?'#3cc2bf':'#218da8') :
            (edge>.78||y<-.01?'#f3d288':'#8fc55b')))
        colors.push(...color.multiplyScalar(.94+.05*Math.sin(i*18.77)).toArray())
    }
    ground.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    ground.computeVertexNormals()
    const land=new T.Mesh(ground,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}))
    land.receiveShadow=true
    scene.add(land)
    const cube=new T.BoxGeometry()
    function part(parent:T.Object3D,color:string,size:number[],at:number[]){
        const mesh=new T.Mesh(cube,new T.MeshStandardMaterial({color}))
        mesh.scale.fromArray(size)
        mesh.position.fromArray(at)
        mesh.castShadow=true
        parent.add(mesh)
        return mesh
    }
    const car=new T.Group()
    scene.add(car)
    part(car,'#ec3923',[3.65,.72,1.8],[0,0,0])
    part(car,'#253044',[1.85,.54,1.6],[-.18,.58,0])
    part(car,'#fff2bf',[1.48,.13,1.64],[-.25,.9,0])
    for(const sign of [-1,1]){
        for(const x of [-1.17,1.17])part(car,'#222139',[.7,.72,.32],[x,-.15,sign*.91])
        part(car,'#fff597',[.14,.32,.49],[1.84,.08,sign*.55])
    }
    const rings=gates.map(([x,y,z],i)=>{
        const gate=new T.Group()
        scene.add(gate)
        gate.position.set(x,y,z)
        const posts=[-1,1].map(side=>part(gate,'#ffb22b',[.31,3.8,.31],[0,1.9,side*3.3]))
        const stripe=part(gate,'#ffb22b',[.38,.05,6.6],[0,.09,0])
        const label=document.createElement('canvas')
        label.width=label.height=128
        const ctx=label.getContext('2d')!
        ctx.fillStyle='#192544'
        ctx.beginPath();ctx.arc(64,64,59,0,Math.PI*2);ctx.fill()
        ctx.strokeStyle='#fff7da';ctx.lineWidth=7;ctx.stroke()
        ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.font='bold 80px system-ui';ctx.fillText(String(i+1),64,92)
        const map=new T.CanvasTexture(label)
        map.colorSpace=T.SRGBColorSpace
        const badge=new T.Sprite(new T.SpriteMaterial({map,depthTest:false}))
        badge.position.set(0,4.4,-3.3)
        badge.scale.setScalar(2.35)
        badge.renderOrder=10
        gate.add(badge)
        return (done:boolean,next:boolean)=>{
            const color=done?'#10bb83':next?'#ff8b12':'#fffaf2'
            for(const mesh of [...posts,stripe])mesh.material.color.set(color)
            badge.material.color.set(done?'#53f5c2':'white')
        }
    })
    const hud=document.querySelector('output')!
    hud.style.cssText='top:3%;left:2%;width:auto;background:#172143dc;padding:.45em .9em;border-radius:2em;font-size:2.5cqw'
    signal.addEventListener('abort',()=>{
        scene.traverse(o=>{
            if(o instanceof T.Mesh || o instanceof T.Sprite){
                o.geometry.dispose()
                for(const m of Array.isArray(o.material)?o.material:[o.material]){
                    m.map?.dispose()
                    m.dispose()
                }
            }
        })
        sun.shadow.dispose()
        renderer.dispose()
    },{once:true})
    return (p:ArrayLike<number>,angle:number,score:number,mask:number)=>{
        car.position.set(p[0],p[1]+.1,p[2])
        car.rotation.y=-angle
        rings.forEach((update,i)=>update(!!(mask&(1<<i)),score===i||!ordered))
        renderer.render(scene,camera)
    }
}
