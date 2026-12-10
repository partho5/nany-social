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

export const all = (selector: string, root: ParentNode = document) =>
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

export const buttons = (text: string, root?: ParentNode) =>
  all('button, [role="button"], a', root).filter((el) => norm(el.innerText) === norm(text))

export const button = (text: string, root?: ParentNode) => buttons(text, root)[0]

/** False when two different buttons carry the same text, so none is clicked blindly. */
export const unambiguous = (text: string) => {
  const found = buttons(text)
  return found.filter((el) => !found.some((other) => other !== el && el.contains(other))).length === 1
}

export function pressButton(el: HTMLElement) {
  // Some pages react to the press, not only to the click.
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }))
  }
  el.click()
}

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

export function fillField(el: HTMLInputElement | HTMLTextAreaElement, value: string, pressEnter = false) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value')!.set!
  el.focus()
  setValue.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  // Some pages (LinkedIn) only take the text into their form when the box is committed, as when the user leaves it.
  el.dispatchEvent(new Event('change', { bubbles: true }))
  if (!pressEnter) {
    el.blur()
    return
  }
  // Give the page time to react to the text before confirming it.
  setTimeout(() => {
    const enter = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }
    el.dispatchEvent(new KeyboardEvent('keydown', enter))
    el.dispatchEvent(new KeyboardEvent('keyup', enter))
  }, 300)
}

/** Hands a bundled picture to a file box, as if the user had chosen it. */
export function uploadFile(input: HTMLInputElement, name: string, dataUrl: string) {
  const [head = '', data = ''] = dataUrl.split(',')
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const files = new DataTransfer()
  files.items.add(new File([bytes], name, { type: head.slice(5, head.indexOf(';')) }))
  input.files = files.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}
