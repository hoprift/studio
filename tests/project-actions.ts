import type {Page} from 'playwright-core'

// Existing browser history entries can still open the version list.
export async function openSavedHistory(page:Page) {
    await page.evaluate(()=>{
        window.history.pushState({...window.history.state,tab:'History'},'')
        window.dispatchEvent(new PopStateEvent('popstate'))
    })
}

export async function duplicateFromLibrary(page:Page) {
    const title=await page.locator('.project-title h1').innerText()
    await page.getByRole('button',{name:'Back to projects'}).first().click()
    await page.locator('article').filter({has:page.getByText(title,{exact:true})}).first().click({button:'right'})
    await page.getByRole('dialog').getByText('Duplicate').click()
    await page.locator('.project-title h1').filter({hasText:'(copy'}).waitFor()
}
