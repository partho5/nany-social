// One step structure for every platform: what to do, what to highlight,
// what to type, and an optional extra note.

export interface StepView {
  id: string
  /** Which part of the journey this step belongs to (1-based). */
  part: number
  title: string
  instruction: string
  note?: string
  /** 'manual' steps are done by the user alone; the guide only waits. */
  kind: 'click' | 'type' | 'manual' | 'info'
  /** What to type. Without `value`, the user chooses it in the side panel. */
  fill?: {
    label: string
    value?: string
    /** Pre-filled in the side panel, where the user may change it. */
    suggested?: string
    maxLength?: number
    pressEnter?: boolean
  }
  /** Shortcuts the side panel offers as buttons. */
  links?: { label: string; url: string }[]
  keys?: { appId: string; secret?: string }
  /**
   * Values to copy in the side panel, in order. The panel highlights the first
   * one not yet copied, and the page stays unhighlighted until all are.
   */
  copyFirst?: string[]
}

export interface Step extends StepView {
  /** Element to highlight. */
  target?: HTMLElement
  /** Field that "Fill this for me" types into. */
  field?: HTMLInputElement
}

export interface PageContext {
  url: URL
  /** True if the field was edited and not saved since. */
  unsaved: (label: string) => boolean
}

export interface PlatformGuide {
  name: string
  startUrl: string
  /** A sign-in page outside the guide's own site. */
  isLoginPage: (url: URL) => boolean
  parts: string[]
  resolve: (page: PageContext) => Step
}

export type GuideMessage =
  | { type: 'guide:state'; copied: string[] }
  | { type: 'guide:fill'; value: string }
  | { type: 'guide:show' }
