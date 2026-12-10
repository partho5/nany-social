import { browser } from '#imports'
import type { ContentScriptContext } from 'wxt/utils/content-script-context'
import { isActing } from '@/lib/guide/auto'
import { enabled, fillField, labelsOf, norm, pressButton, uploadFile } from '@/lib/guide/dom'
import { createHighlighter } from '@/lib/guide/highlight'
import type { GuideMessage, PlatformGuide, Step, StepView } from '@/lib/guide/types'

const YOUR_TURN = {
  click: 'Your turn: click here',
  type: 'Your turn: type here',
  manual: 'Your turn',
  info: 'Your turn: look here'
}

/** The page side of every platform's guide: answers the side panel, draws the highlight, acts. */
export function runGuide(ctx: ContentScriptContext, guides: PlatformGuide[]) {
  const highlighter = createHighlighter()
  const edited = new Set<string>()
  const presses = new Map<string, { count: number; at: number }>()
  let copiedAt = 0
  let path = location.pathname
  let lastAsked = 0
  let visit = Date.now()
  // The panel's extra tick box, as last told.
  let option = true
  // Each box is filled once, so a user who clears it can type their own.
  const autoFilled = new WeakSet<Element>()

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
      if (!clicked) return
      const text = norm(clicked.innerText)
      if (['save changes', 'save', 'discard', 'discard changes'].includes(text)) edited.clear()
      presses.set(text, { count: (presses.get(text)?.count ?? 0) + 1, at: Date.now() })
    },
    { capture: true }
  )

  ctx.addEventListener(document, 'copy', () => (copiedAt = Date.now()), { capture: true })

  const pressed = (text: string) => {
    const press = presses.get(norm(text))
    return press && { count: press.count, ago: Date.now() - press.at, copiedSince: copiedAt > press.at }
  }

  const skipKey = (guide: PlatformGuide, key: string) => `nany:skip:${guide.id}:${key}`

  const current = (guide: PlatformGuide): Step => {
    if (location.pathname !== path) {
      path = location.pathname
      edited.clear()
      presses.clear()
      visit = Date.now()
    }
    return guide.resolve({
      url: new URL(location.href),
      option,
      unsaved: (label) => edited.has(norm(label)),
      pressed,
      skipped: (key) => sessionStorage.getItem(skipKey(guide, key)) !== null
    })
  }

  const autoOf = ({ id, autoRule: rule }: Step): StepView['auto'] => {
    if (!rule) return undefined
    const scope = rule.repeatable ? `${visit}|${path}` : path
    return {
      key: `${scope}|${id}`,
      after: rule.after && `${scope}|${rule.after}`,
      link: rule.link,
      delay: rule.delay,
      needsTerms: rule.needsTerms
    }
  }

  browser.runtime.onMessage.addListener((message: GuideMessage, _sender, sendResponse) => {
    const guide = guides.find((g) => g.id === message.guide)
    // Not ours: another guide on this site answers.
    if (!guide) return
    if (message.type === 'guide:state') option = message.option
    let step = current(guide)
    if (message.type === 'guide:state') {
      if (step.field && step.autoFill && !autoFilled.has(step.field)) {
        autoFilled.add(step.field)
        fillField(step.field, step.autoFill)
        step = current(guide)
      }
      lastAsked = Date.now()
      const auto = autoOf(step)
      const acting = isActing(auto, message.done, message.clickForMe, message.accepted)
      // While something must be copied in the panel, only the panel glows.
      const copying = !acting && step.copyFirst?.some((key) => !message.copied.includes(key))
      let tag = YOUR_TURN[step.kind]
      if (acting) tag = step.fill ? 'Filling…' : 'Clicking…'
      else if (step.fill?.pressEnter) tag = 'Your turn: paste here, then press Enter'
      else if (step.fill) tag = 'Your turn: paste here'
      highlighter.show(step.id, copying ? undefined : step.target, step.tag ?? tag, acting, step.tagLift)
      const { target: _target, tag: _tag, tagLift: _tagLift, field: _field, upload: _upload, autoFill: _autoFill, autoRule: _autoRule, ...view } = step
      sendResponse({ ...view, auto } satisfies StepView)
    } else if (message.type === 'guide:auto') {
      // The page may have changed during the pause; act only on the same step.
      if (step.id === message.id) {
        if (step.upload) uploadFile(step.upload.input, step.upload.name, step.upload.dataUrl)
        else if (step.field && step.fill) fillField(step.field, step.fill.value, step.fill.pressEnter)
        else if (step.target && enabled(step.target)) pressButton(step.target)
      }
      sendResponse(true)
    } else if (message.type === 'guide:fill' && step.field && step.fill) {
      fillField(step.field, step.fill.value, step.fill.pressEnter)
      sendResponse(true)
    } else if (message.type === 'guide:skip') {
      sessionStorage.setItem(skipKey(guide, message.key), '1')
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
