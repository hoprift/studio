// Run after cargo build. Only use a fresh, disposable PostgreSQL cluster.
import { execFileSync, spawn } from 'node:child_process'
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { resolve,dirname } from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
const pgPath = '../../gameengine/platform/node_modules/pg/lib/index.js'
const {default:pg}: {default:{Client:new(options:{connectionString:string})=>{
    connect():Promise<void>
    query(sql:string):Promise<unknown>
    end():Promise<void>
}}} = await import(pgPath)
export type TestApi = {base:string,jwt:(sub:string)=>string}

export async function withApi(runTests:(api:TestApi)=>Promise<void>) {
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwks = createServer((_, res) =>
    res.end(
        JSON.stringify({
            keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'RS256' }],
        })
    )
)
async function listen(server:ReturnType<typeof createServer>) {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address=server.address()
    assert(address && typeof address!=='string')
    return address.port
}
async function port() {
    const server = createServer()
    const value = await listen(server)
    server.close()
    await once(server, 'close')
    return value
}
const bin = process.env.PG_BIN || resolve('../gameengine/platform/node_modules/@embedded-postgres/windows-x64/native/bin')
const dir = mkdtempSync(resolve('node_modules/studio-test-'))
const data = resolve(dir, 'data')
const run = (name:string, ...args:string[]) =>
    execFileSync(resolve(bin, name + (process.platform === 'win32' ? '.exe' : '')), ['-D', data, ...args], {
        windowsHide: true,
        stdio: 'ignore',
    })
const password = randomUUID()
const billing = randomUUID()
const origin = 'http://127.0.0.1:' + (await listen(jwks))
const dbPort = await port()
const url = 'postgres://tester:' + password + '@127.0.0.1:' + dbPort + '/postgres'
const db = new pg.Client({ connectionString: url })
let api,
    running = false
try {
    writeFileSync(resolve(dir, 'pw'), password + '\n', { mode: 0o600 })
    run(
        'initdb',
        '-U',
        'tester',
        '--locale=C',
        '--encoding=UTF8',
        '--auth=scram-sha-256',
        '--pwfile=' + resolve(dir, 'pw')
    )
    run('pg_ctl', '-l', resolve(dir, 'log'), '-o', '-h 127.0.0.1 -p ' + dbPort, '-w', 'start')
    running = true
    await db.connect()
    await db.query(`CREATE TABLE "user"(id text PRIMARY KEY,name text);
        CREATE TABLE "session"(id text PRIMARY KEY,"userId" text,"expiresAt" timestamptz);
        INSERT INTO "user" VALUES ('a','Alice'),('b','Bob');
        INSERT INTO "session" VALUES ('a','a',now()+interval '1 hour'),('b','b',now()+interval '1 hour')`)
    const PORT = await port()
    const base = 'http://127.0.0.1:' + PORT
    api = spawn(resolve('../gameengine/platform/api/target/debug/hoprift-api' + (process.platform === 'win32' ? '.exe' : '')), [], {
        windowsHide: true,
        stdio: 'inherit',
        env: {
            ...process.env,
            PORT:String(PORT),
            RENDER: 'true',
            AUTH_INTERNAL_URL: origin,
            HOPRIFT_ORIGIN: origin,
            BILLING_KEY: billing,
            DATABASE_URL: url,
        },
    })
    await once(api, 'spawn')
    for (let i = 0; i < 100; i++) {
        if (api.exitCode !== null) throw Error('API exited')
        if (await fetch(base + '/healthz').catch(() => false)) break
        await wait(100)
    }
    function jwt(sub:string) {
        const encode = (v:unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
        const input =
            encode({ alg: 'RS256', kid: 'test' }) +
            '.' +
            encode({
                sub,
                sid: sub,
                iss: origin,
                aud: 'hoprift-api',
                exp: Math.floor(Date.now() / 1000) + 600,
            })
        return input + '.' + sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')
    }
    await runTests({base,jwt})
} finally {
    if (api?.pid && api.exitCode === null) {
        const closed = once(api, 'exit')
        api.kill()
        await closed
    }
    jwks.close()
    await db.end()
    if (running) run('pg_ctl', '-m', 'fast', '-w', 'stop')
    assert.equal(dirname(dir),resolve('node_modules'))
    rmSync(dir, { recursive: true })
}
}