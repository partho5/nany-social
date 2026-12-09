// Pink asks the user to act; blue says the guide is acting.
const YOURS = '#ff1493'
const OURS = '#2457ff'

export function createHighlighter() {
  const host = document.createElement('div')
  const shadow = host.attachShadow({ mode: 'closed' })
  shadow.innerHTML = `
    <style>
      .box { --c: ${YOURS}; position: fixed; z-index: 2147483647; pointer-events: none; display: none;
        border: 4px solid var(--c); outline: 2px solid #fff; border-radius: 10px;
        animation: pulse 1s ease-in-out infinite; }
      .ours { --c: ${OURS}; }
      .tag { position: absolute; left: -4px; bottom: calc(100% + 8px + var(--lift, 0px)); white-space: nowrap;
        background: var(--c); color: #fff; font: 700 14px/1 system-ui, sans-serif;
        padding: 8px 10px; border-radius: 6px; }
      .below .tag { bottom: auto; top: calc(100% + 8px); }
      /* Beside the target, when there is room: above it, the tag covers the line of the page above. */
      /* A wide target with no room beside it: the tag sits at its right end, so it leaves the labels on the left readable. */
      .end .tag { left: auto; right: -4px; }
      .right .tag { bottom: auto; top: 50%; left: calc(100% + 14px); transform: translateY(-50%); }
      @keyframes pulse {
        0%, 100% { box-shadow: 0 0 12px 4px color-mix(in srgb, var(--c) 55%, transparent); }
        50% { box-shadow: 0 0 28px 12px color-mix(in srgb, var(--c) 75%, transparent); }
      }
    </style>
    <div class="box"><span class="tag"></span></div>`
  const box = shadow.querySelector<HTMLElement>('.box')!
  const tag = shadow.querySelector<HTMLElement>('.tag')!
  let target: HTMLElement | undefined
  let stepId = ''
  let frame = 0

  const follow = () => {
    const rect = target?.isConnected ? target.getBoundingClientRect() : undefined
    box.style.display = rect && rect.width > 0 ? 'block' : 'none'
    if (rect) {
      box.style.left = `${rect.left - 8}px`
      box.style.top = `${rect.top - 8}px`
      box.style.width = `${rect.width + 8}px`
      box.style.height = `${rect.height + 8}px`
      box.classList.toggle('below', rect.top < 60)
      const beside = rect.right + 14 + tag.offsetWidth + 24 < window.innerWidth
      box.classList.toggle('right', beside)
      box.classList.toggle('end', !beside && rect.width > tag.offsetWidth * 2)
    }
    frame = requestAnimationFrame(follow)
  }

  const scroll = () => target?.scrollIntoView({ block: 'center', behavior: 'smooth' })

  const hide = () => {
    cancelAnimationFrame(frame)
    target = undefined
    stepId = ''
    host.remove()
  }

  return {
    show(id: string, element: HTMLElement | undefined, label: string, ours = false, lift = 0) {
      if (!element) return hide()
      // Scroll once per step, so the user stays free to scroll elsewhere.
      const isNew = id !== stepId
      stepId = id
      target = element
      tag.textContent = label
      box.style.setProperty('--lift', `${lift}px`)
      box.classList.toggle('ours', ours)
      if (!host.isConnected) {
        document.documentElement.append(host)
        follow()
      }
      if (!isNew) return
      const rect = element.getBoundingClientRect()
      if (rect.top < 60 || rect.bottom > window.innerHeight - 20) scroll()
    },
    scroll,
    hide
  }
}
