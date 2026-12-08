// Elements are found by what the user can read (button text, field labels),
// not by class names, which platforms change often.

export const norm = (text: string | null | undefined) =>
  (text ?? '')
    .replace(/[​ ]/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

export function visible(el: Element) {
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== 'hidden'
}

const all = (selector: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLElement>(selector)].filter(visible)

export function labelsOf(el: Element): string[] {
  const input = el as HTMLInputElement
  const byId = (el.getAttribute('aria-labelledby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.innerText)
  return [...[...(input.labels ?? [])].map((l) => l.innerText), ...byId, el.getAttribute('aria-label')]
    .map(norm)
    .filter(Boolean)
}

export const button = (text: string, root?: ParentNode) =>
  all('button, [role="button"], a', root).find((el) => norm(el.innerText) === norm(text))

export const labelled = (selector: string, name: string) =>
  all(selector).find((el) => labelsOf(el).includes(norm(name)))

/** For labels with a changing suffix, such as "Content management (5)". */
export const labelledStart = (selector: string, name: string) =>
  all(selector).find((el) => labelsOf(el).some((l) => l.startsWith(norm(name))))

export const field = (label: string) => labelled('input', label) as HTMLInputElement | undefined

export const enabled = (el: HTMLElement) =>
  el.getAttribute('aria-disabled') !== 'true' && !(el as HTMLButtonElement).disabled

export const pageHas = (text: string) => norm(document.body.innerText).includes(norm(text))

export const textElement = (text: string) =>
  all('span, div, a, h1, h2, h3, h4').find((el) => norm(el.textContent) === norm(text))

/** Walks up from `from` to the first ancestor where `find` succeeds. */
export function nearby<T>(from: Element, find: (root: Element) => T | undefined, levels = 8) {
  let root: Element | null = from
  for (let i = 0; root && i < levels; i++, root = root.parentElement) {
    const found = find(root)
    if (found !== undefined) return found
  }
  return undefined
}

export function fillField(el: HTMLInputElement, value: string, pressEnter = false) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  el.focus()
  setValue.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  if (!pressEnter) return
  // Give the page time to react to the text before confirming it.
  setTimeout(() => {
    const enter = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }
    el.dispatchEvent(new KeyboardEvent('keydown', enter))
    el.dispatchEvent(new KeyboardEvent('keyup', enter))
  }, 300)
}
