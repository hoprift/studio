import { copyFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const target = resolve(process.argv[2] ?? '../hoprift', 'studio')
await mkdir(target, {recursive:true})
for (const file of ['index.html','main.tsx','model.ts','style.css','Cover.tsx','Game.tsx','Editor.tsx','editor.css'])
    await copyFile(file, resolve(target,file))
