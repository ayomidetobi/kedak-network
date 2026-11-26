import { afterEach, describe, expect, it } from 'vitest'
import { installDemoLock } from './demoLock'
import { DEMO_DISABLED_TITLE, demoReadOnlyHits } from './demoStatus'

let stop: (() => void) | undefined

afterEach(() => {
  stop?.()
  stop = undefined
  document.body.innerHTML = ''
})

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('installDemoLock', () => {
  it('disables saving controls with the read-only title, and restores them', () => {
    document.body.innerHTML = `
      <form id="edit"><input name="n"><button type="submit" title="Save it">Save</button></form>
      <input type="file" id="upload">
      <div class="p-toggleswitch"><input type="checkbox" id="switch"></div>
      <li draggable="true" id="drag">Row</li>
      <button type="button" id="nav">Open</button>`
    stop = installDemoLock()
    const submit = document.querySelector<HTMLButtonElement>('#edit button')!
    expect(submit.disabled).toBe(true)
    expect(submit.title).toBe(DEMO_DISABLED_TITLE)
    expect(document.querySelector<HTMLInputElement>('#upload')!.disabled).toBe(true)
    expect(document.querySelector<HTMLInputElement>('#switch')!.disabled).toBe(true)
    expect(document.querySelector('#drag')!.getAttribute('draggable')).toBe('false')
    expect(document.querySelector<HTMLButtonElement>('#nav')!.disabled).toBe(false)

    stop()
    stop = undefined
    expect(submit.disabled).toBe(false)
    expect(submit.title).toBe('Save it')
    expect(document.querySelector('#drag')!.getAttribute('draggable')).toBe('true')
  })

  it('leaves search forms and opted-out areas alone', () => {
    document.body.innerHTML = `
      <form role="search"><button type="submit" id="find">Search</button></form>
      <form data-demo-allow><button type="submit" id="request">Request a demo</button></form>`
    stop = installDemoLock()
    expect(document.querySelector<HTMLButtonElement>('#find')!.disabled).toBe(false)
    expect(document.querySelector<HTMLButtonElement>('#request')!.disabled).toBe(false)
  })

  it('locks controls added later and stops a form submitted anyway', async () => {
    stop = installDemoLock()
    const form = document.createElement('form')
    form.innerHTML = '<button type="submit">Save</button>'
    let handled = false
    form.addEventListener('submit', () => (handled = true))
    document.body.append(form)
    await flush()
    expect(form.querySelector('button')!.disabled).toBe(true)

    const before = demoReadOnlyHits.value
    const event = new Event('submit', { bubbles: true, cancelable: true })
    form.dispatchEvent(event)
    expect(handled).toBe(false)
    expect(event.defaultPrevented).toBe(true)
    expect(demoReadOnlyHits.value).toBe(before + 1)
  })

  it('re-disables a control a re-render switched back on', async () => {
    document.body.innerHTML = '<form><button type="submit" id="s">Save</button></form>'
    stop = installDemoLock()
    const button = document.querySelector<HTMLButtonElement>('#s')!
    button.disabled = false
    await flush()
    expect(button.disabled).toBe(true)
  })
})
