// Small builders shared by every platform's steps.
import type { Step } from './types'
import { unambiguous } from './dom'

/** A step the guide may do itself on every visit to the page; `after` ties it to an earlier one. */
export const wizard = (after?: string) => ({ repeatable: true, after })
export const nextRule = (after?: string) => (unambiguous('Next') ? wizard(after) : undefined)

export const click = (
  id: string,
  part: number,
  title: string,
  instruction: string,
  target?: HTMLElement,
  more?: Partial<Step>
): Step => ({ id, part, title, instruction, target, kind: 'click', ...more })

export const waiting = (part: number): Step => ({
  id: 'waiting',
  part,
  kind: 'info',
  title: 'Waiting for the page',
  instruction: 'The page is still loading.',
  note: 'If this stays for long, reload the page.'
})

/** Nothing left to do on this page: go on to the next one, by itself after a pause. */
export const advance = (id: string, part: number, title: string, instruction: string, label: string, url: string): Step => ({
  id,
  part,
  kind: 'info',
  title,
  instruction,
  links: [{ label, url }],
  autoRule: { link: url }
})
