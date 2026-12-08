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
      const step = current()
      if (message.type === 'guide:state') {
        lastAsked = Date.now()
        // While something must be copied in the panel, only the panel glows.
        const copying = step.copyFirst?.some((key) => !message.copied.includes(key))
        const tag = step.fill?.pressEnter ? 'Paste here, then press Enter' : step.copyFirst && step.fill ? 'Paste here' : TAGS[step.kind]
        // The same when the panel holds a ready-made value to fill in.
        const inPanel = copying || step.fill?.suggested !== undefined
        highlighter.show(step.id, inPanel ? undefined : step.target, tag)
        const { target: _target, field: _field, ...view } = step
        sendResponse(view satisfies StepView)
      } else if (message.type === 'guide:fill' && step.field && step.fill) {
        fillField(step.field, step.fill.value ?? message.value, step.fill.pressEnter)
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
