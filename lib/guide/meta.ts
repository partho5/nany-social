// The parts of the Meta developer site that every Meta platform (Facebook, Instagram) shares:
// the apps list, the create-app screens and the password dialog. See docs/facebook-flow.md.
import { suggestedAppName } from '@/lib/config'
import { button, enabled, field, labelled, labelledStart, nearby, pageHas, unambiguous } from './dom'
import { click, nextRule, waiting, wizard } from './helpers'
import type { PageContext, Step } from './types'

export const ORIGIN = 'https://developers.facebook.com'
export const NAME_LIMIT = 30
export const appUrl = (id: string, path: string) => `${ORIGIN}/apps/${id}/${path}`

export interface MetaFlow {
  /** Which part of the journey the create-app screens belong to. */
  part: number
  /** The use case to tick, and the filter that shows it. */
  useCase: { card: string; filter: string }
}

export function passwordStep(part: number): Step | undefined {
  const input = [...document.querySelectorAll<HTMLInputElement>('input[type="password"]')].find(
    (el) => el.getBoundingClientRect().width > 0
  )
  if (!input && !pageHas('Please re-enter your password')) return undefined
  return {
    id: 'password',
    part,
    kind: 'manual',
    title: 'Your turn: enter your password',
    instruction: 'Type your Facebook password yourself, then press the button to continue.',
    note: 'This guide never reads or types your password. It carries on by itself afterwards.',
    target: input
  }
}

export function creationStep(flow: MetaFlow): Step {
  const next = button('Next')
  const name = field('App name')
  if (name) {
    if (!name.value.trim()) {
      return {
        id: 'app-name',
        part: flow.part,
        kind: 'type',
        title: 'Name your app',
        instruction: 'Type a name for your app in the highlighted box.',
        note: `For example: ${suggestedAppName(NAME_LIMIT)}. Up to ${NAME_LIMIT} characters, without words like "Facebook" or "FB".`,
        target: name,
        field: name,
        autoFill: suggestedAppName(NAME_LIMIT)
      }
    }
    // Gone on by itself only with the suggested name, after time to stop and write another.
    const suggested = name.value.trim() === suggestedAppName(NAME_LIMIT)
    return click('details-next', flow.part, 'Continue', 'Your app name is filled in, and you can change it. Check the email, then click Next.', next, {
      note: 'If Next stays grey, delete the name and type it yourself.',
      autoRule: suggested && next && enabled(next) && unambiguous('Next') ? { repeatable: true, delay: 5000 } : undefined
    })
  }

  if (pageHas('Add use cases')) {
    if (next && enabled(next)) {
      return click('use-case-next', flow.part, 'Continue', 'Click Next.', next, {
        note: `Only "${flow.useCase.card}" should be ticked.`,
        autoRule: nextRule('use-case')
      })
    }
    const card = labelled('[role="button"]', flow.useCase.card)
    if (card) return click('use-case', flow.part, 'Choose what the app does', `Click "${flow.useCase.card}".`, card, { autoRule: wizard() })
    const filter = labelledStart('input[type="radio"]', flow.useCase.filter)
    return click('use-case-filter', flow.part, 'Choose what the app does', `Click "${flow.useCase.filter}".`, filter, { autoRule: wizard() })
  }

  if (pageHas('Which business portfolio')) {
    if (next && enabled(next)) {
      return click('business-next', flow.part, 'Continue', 'Click Next.', next, { autoRule: nextRule('business') })
    }
    const skip = labelled('input[type="radio"]', "I don't want to connect a business portfolio yet.")
    return click('business', flow.part, 'Business portfolio', 'Choose "I don\'t want to connect a business portfolio yet".', skip, { autoRule: wizard() })
  }

  if (pageHas('Publishing requirements')) {
    return click('requirements', flow.part, 'Continue', 'Click Next.', next, { autoRule: nextRule() })
  }

  if (pageHas('By proceeding')) {
    return click('create', flow.part, 'Create your app', 'Check the details, then click "Create app".', button('Create app'), {
      note: 'There is no separate accept button: clicking "Create app" accepts the Meta Platform Terms and Developer Policies.',
      autoRule: unambiguous('Create app') ? { repeatable: true, delay: 3000, needsTerms: true } : undefined
    })
  }
  return waiting(flow.part)
}


/** The first screens of Meta's developer site, shared by every Meta platform. */
export function startStep(path: string, flow: MetaFlow): Step | undefined {
  if (path === '/apps') {
    const create = button('Create App')
    if (!create) return waiting(flow.part)
    return click('start', flow.part, 'Start a new app', 'Click "Create App".', create, {
      note: 'Already made your app? Click it in the list instead.',
      // Someone with an app already may prefer it, so allow time to stop.
      autoRule: unambiguous('Create App') ? { delay: 3000 } : undefined
    })
  }
  if (path.startsWith('/apps/creation')) return creationStep(flow)
  if (/^\/apps\/\d+(\/|$)/.test(path)) return undefined

  const myApps = button('My Apps')
  if (myApps) {
    return click('my-apps', flow.part, 'Open your apps', 'Click "My Apps".', myApps, {
      autoRule: unambiguous('My Apps') ? {} : undefined
    })
  }
  const login = button('Login')
  if (login) {
    return click('login', flow.part, 'Your turn: log in', 'Click "Login" and sign in yourself.', login, {
      kind: 'manual',
      note: 'The guide carries on by itself once you are in.'
    })
  }
  // A first visit: Meta wants the account registered as a developer before it shows "My Apps".
  const register = button('Get Started')
  if (register || path.startsWith('/async/registration')) {
    return click('register', flow.part, 'Your turn: register as a developer', 'Click "Get Started" and follow what Meta asks.', register, {
      kind: 'manual',
      note: 'Meta may ask you to accept its terms and confirm your phone or email. The guide carries on once "My Apps" appears.'
    })
  }
  // Narrow windows can tuck the link away, so offer the way in from the panel.
  return {
    id: 'elsewhere',
    part: flow.part,
    kind: 'info',
    title: 'Go to your apps',
    instruction: 'Open the "My Apps" page to continue.',
    links: [{ label: 'Open My Apps', url: `${ORIGIN}/apps/` }]
  }
}

/** What was found on the keys screen: the ID, the secret (once revealed), and the "Show" button. */
export interface FoundKeys {
  appId: string
  secret?: string
  show?: HTMLElement
  /** The element holding the secret, highlighted when the user has to copy it by hand. */
  target?: HTMLElement
  /** The secret still shows as dots. */
  masked: boolean
}

/**
 * The last screen of a Meta platform: "Show" is clicked and the secret (32 hex characters) is read.
 * If it cannot be read, the user pastes it.
 */
export function revealKeysStep(
  page: PageContext,
  part: number,
  found: FoundKeys,
  names: { id: string; secret: string },
  who: string
): Step {
  const { appId, secret, show, masked, target } = found
  if (secret) {
    return { id: 'done', part, kind: 'info', title: 'All done', instruction: 'Saving your keys…', keys: { appId, secret } }
  }
  const press = page.pressed('Show')
  // Revealed in a form we cannot read, or pressing "Show" gets nowhere.
  if (!appId || (press && press.ago > 2500 && (!masked || !show || press.count >= 2))) {
    return {
      id: 'paste-secret',
      part,
      kind: 'manual',
      title: `Your turn: copy the ${names.secret}`,
      instruction: appId
        ? `Copy the ${names.secret} on the page, then paste it in the box below.`
        : `Copy the ${names.id} and the ${names.secret} on the page, then paste them in the boxes below.`,
      target: press?.copiedSince ? undefined : target,
      tag: 'Your turn: copy this',
      askSecret: { spot: !!press?.copiedSince },
      keys: { appId }
    }
  }
  return click('show-secret', part, 'Get your keys', `Click "Show" next to ${names.secret}.`, show, {
    note: `${who} may ask for your password.`,
    keys: { appId },
    autoRule: show ? wizard() : undefined
  })
}
