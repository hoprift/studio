import { useEffect, useState } from 'react'
import { Header } from './components/Header'
import { platform, watchProfile } from './lib/session'
import type { Profile } from './lib/model'
import { Studio } from './Studio'
import { StudioSkeleton } from './components/StudioSkeleton'

const home = platform + '/'
export function App() {
    const [user,setUser] = useState<Profile | null | 'loading' | 'error'>('loading')
    useEffect(() => {
        if (import.meta.env.DEV && sessionStorage.getItem('studio.offline')==='1') {
            setUser({code:'offline',name:'Local preview',credits:0,plan:'Local'})
            return
        }
        return watchProfile(setUser)
    },[])
    if (user === 'loading') return <StudioSkeleton/>
    const account = typeof user === 'object' && user
    if (account) return <Studio key={JSON.stringify([account.code,account.studioApi])} user={account}/>
    return <>
        <Header/>
        <main className="shell">{user === 'error' ?
            <p>Couldn’t load your account. <button className="back" onClick={() => location.reload()}>Retry</button></p> :
            <><h1>Your game studio</h1><p>Sign in to create and play your own games.</p><a className="action primary" href={home+'#profile'}>Sign in on Hoprift ↗</a></>}
        </main>
    </>
}
