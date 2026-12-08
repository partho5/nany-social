import { labelsOf, fillField, norm } from '@/lib/guide/dom'
import { facebook } from '@/lib/guide/facebook'
import { createHighlighter } from '@/lib/guide/highlight'
import type { GuideMessage, Step, StepView } from '@/lib/guide/types'

const TAGS = { click: 'Click here', type: 'Type here', manual: 'Your turn', info: 'Look here' }

export default defineContentScript({
  matches: ['*://developers.facebook.com/*'],
  main(ctx) {
    const highlighter = createHighlighter()
    const edited = new Set<string>()
    let path = location.pathname
    let lastAsked = 0
    // Each box is filled once, so a user who clears it can type their own.
    const autoFilled = new WeakSet<HTMLInputElement>()

    ctx.addEventListener(
      document,
      'input',
      (event) => labelsOf(event.target as Element).forEach((label) => edited.add(label)),
      { capture: true }
    )
    ctx.addEventListener(
      document,
      'click',
      (event) => {
        const clicked = (event.target as Element).closest<HTMLElement>('button, [role="button"]')
        if (clicked && ['save changes', 'discard'].includes(norm(clicked.innerText))) edited.clear()
      },
      { capture: true }
    )

    const current = (): Step => {
      if (location.pathname !== path) {
        path = location.pathname
        edited.clear()
      }
      return facebook.resolve({ url: new URL(location.href), unsaved: (label) => edited.has(norm(label)) })
    }

    browser.runtime.onMessage.addListener((message: GuideMessage, _sender, sendResponse) => {
      let step = current()
      if (message.type === 'guide:state') {
        if (step.field && step.autoFill && !autoFilled.has(step.field)) {
          autoFilled.add(step.field)
          fillField(step.field, step.autoFill)
          step = current()
        }
        lastAsked = Date.now()
        // While something must be copied in the panel, only the panel glows.
        const copying = step.copyFirst?.some((key) => !message.copied.includes(key))
        const tag = step.fill?.pressEnter ? 'Paste here, then press Enter' : step.copyFirst && step.fill ? 'Paste here' : TAGS[step.kind]
        highlighter.show(step.id, copying ? undefined : step.target, tag)
        const { target: _target, field: _field, autoFill: _autoFill, ...view } = step
        sendResponse(view satisfies StepView)
      } else if (message.type === 'guide:fill' && step.field && step.fill) {
        fillField(step.field, step.fill.value, step.fill.pressEnter)
        sendResponse(true)
      } else if (message.type === 'guide:show') {
        highlighter.scroll()
        sendResponse(true)
      }
    })

    // The side panel asks twice a second. Silence means it was closed.
    ctx.setInterval(() => {
      if (Date.now() - lastAsked > 2000) highlighter.hide()
    }, 1000)
    ctx.onInvalidated(highlighter.hide)
  }
})
