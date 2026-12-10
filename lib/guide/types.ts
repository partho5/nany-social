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
  /** A fixed value to copy, or to have typed with "Fill this for me". */
  fill?: { label: string; value: string; pressEnter?: boolean }
  /** For a step the page may not show as done: a panel button that moves on, remembered in the tab. */
  skip?: { key: string; label: string }
  /** Shortcuts the side panel offers as buttons. */
  links?: { label: string; url: string; newTab?: boolean }[]
  /** The keys belong to another platform (Threads inside the Facebook guide): saved there, and the guide goes on. */
  keysFor?: string
  /** Names of those keys, when they differ from the guide's own. */
  keyLabels?: { id: string; secret: string }
  /** An empty `appId` means the guide could not read it either, so the user pastes both. */
  keys?: { appId: string; secret?: string }
  /** Offer a paste box for a Secret the guide cannot read; `spot` highlights it. */
  askSecret?: { spot: boolean }
  /**
   * Values to copy in the side panel, in order. The panel highlights the first
   * one not yet copied, and the page stays unhighlighted until all are.
   */
  copyFirst?: string[]
  /** Set when there is nothing to decide, so the guide may do this step itself. */
  auto?: { key: string; after?: string; link?: string; delay?: number; needsTerms?: boolean }
}

export interface Step extends StepView {
  /** Element to highlight. */
  target?: HTMLElement
  /** Replaces the usual wording on the highlight. */
  tag?: string
  /** Raises the tag this many pixels, when something on the page right above the target must stay readable. */
  tagLift?: number
  /** Field that the guide types into. */
  field?: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  /** A picture carried by the extension, put into the page's file box instead of the user choosing one. */
  upload?: { input: HTMLInputElement; name: string; dataUrl: string }
  /** Typed into `field` right away, without the user asking. */
  autoFill?: string
  /** Rule for doing this step for the user; turned into `auto` for the panel. */
  autoRule?: {
    /** Only if the guide itself did this earlier step. */
    after?: string
    /** Do it again on a new visit to the page. Otherwise once per session. */
    repeatable?: boolean
    /** Open this address instead of clicking on the page. */
    link?: string
    /** A longer pause with a Stop button, for steps the user may not want. */
    delay?: number
    /** Only once the user has accepted the platform's terms in the panel. */
    needsTerms?: boolean
  }
}

export interface PageContext {
  url: URL
  /** The panel's extra tick box (`PlatformGuide.option`). */
  option: boolean
  /** True if the field was edited and not saved since. */
  unsaved: (label: string) => boolean
  /** True once the user pressed the panel button of a step's `skip`. */
  skipped: (key: string) => boolean
  /** Presses of a button with this text on this page, and whether anything was copied since. */
  pressed: (text: string) => { count: number; ago: number; copiedSince: boolean } | undefined
}

export interface PlatformGuide {
  /** Name under which this platform's keys are saved. */
  id: string
  name: string
  startUrl: string
  /** An extra part the user may untick, such as Threads inside the Facebook guide. */
  option?: { label: string; hint: string }
  /** A second platform whose keys this guide may also collect. */
  alsoSaves?: { id: string; name: string }
  /** The page of the app these keys belong to, to carry on with it instead of making another. */
  appPage?: (keys: { appId: string }) => string
  /** Words for a page outside the guide's site where the user has something to do. */
  sidePage?: (url: URL) => { title: string; text: string } | undefined
  /** A sign-in page outside the guide's own site. */
  isLoginPage: (url: URL) => boolean
  parts: string[]
  /** What this platform calls the two values the user ends up with. */
  keyLabels: { id: string; secret: string }
  /** Terms that a step accepts, shown with a tick box before the guide may do it. */
  terms?: { label: string; links: { label: string; url: string }[]; acceptedByDefault?: boolean }
  /** Something to know before starting, shown on the first screen of the guide. */
  startNote?: string
  /** Something to know before using the keys, shown on the final screen. */
  finishedNote?: { title: string; text: string }
  resolve: (page: PageContext) => Step
}

/** What the side panel asks of the page. `guide` names the platform, since one site can host several guides. */
export type GuideMessage = { guide: string } & (
  | { type: 'guide:state'; copied: string[]; done: Record<string, number>; clickForMe: boolean; accepted: boolean; option: boolean }
  | { type: 'guide:auto'; id: string }
  | { type: 'guide:fill' }
  | { type: 'guide:show' }
  | { type: 'guide:skip'; key: string }
)
