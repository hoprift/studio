import type { Profile } from './model'
import { parseProjects } from './model'

export const platform = import.meta.env.DEV ? 'http://127.0.0.1:5189' : 'https://hoprift.ahsmus.com'

export function watchProfile(update:(value:Profile | null | 'error')=>void) {
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.title = 'Hoprift account'
    frame.src = platform + '/account-bridge.html'
    let timer:number
    function timeout() {
        clearTimeout(timer)
        timer = window.setTimeout(() => update('error'), 30000)
    }
    function refresh() {
        timeout()
        frame.contentWindow?.postMessage('hoprift.profile',platform)
    }
    function receive(event:MessageEvent) {
        if (event.origin !== platform || event.source !== frame.contentWindow ||
            event.data?.type !== 'hoprift.profile') return
        clearTimeout(timer)
        const {profile,legacy} = event.data
        if (profile === null) return update(null)
        if (!profile?.code || !Number.isFinite(profile.credits)) return update('error')
        if (typeof legacy === 'string') {
            const key = 'hoprift.studio.v1.' + profile.code
            try {
                if (localStorage.getItem(key) === null)
                    localStorage.setItem(key,JSON.stringify(parseProjects(legacy)))
            } catch { return update('error') }
        }
        update(profile)
    }
    timeout()
    window.addEventListener('message',receive)
    window.addEventListener('focus',refresh)
    frame.onload = refresh
    document.body.append(frame)
    return () => {
        clearTimeout(timer)
        window.removeEventListener('message',receive)
        window.removeEventListener('focus',refresh)
        frame.remove()
    }
}
