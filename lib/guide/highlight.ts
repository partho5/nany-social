const COLOR = '#ff1493'

export function createHighlighter() {
  const host = document.createElement('div')
  const shadow = host.attachShadow({ mode: 'closed' })
  shadow.innerHTML = `
    <style>
      .box { position: fixed; z-index: 2147483647; pointer-events: none; display: none;
        border: 4px solid ${COLOR}; border-radius: 10px; animation: pulse 1s ease-in-out infinite; }
      .tag { position: absolute; left: -4px; bottom: calc(100% + 6px); white-space: nowrap;
        background: ${COLOR}; color: #fff; font: 700 14px/1 system-ui, sans-serif;
        padding: 8px 10px; border-radius: 6px; }
      .below .tag { bottom: auto; top: calc(100% + 6px); }
      @keyframes pulse {
        0%, 100% { box-shadow: 0 0 0 3px ${COLOR}55, 0 0 12px 4px ${COLOR}88; }
        50% { box-shadow: 0 0 0 9px ${COLOR}33, 0 0 28px 12px ${COLOR}aa; }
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
    show(id: string, element: HTMLElement | undefined, label: string) {
      if (!element) return hide()
      // Scroll once per step, so the user stays free to scroll elsewhere.
      const isNew = id !== stepId
      stepId = id
      target = element
      tag.textContent = label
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
