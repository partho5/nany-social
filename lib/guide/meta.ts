// The parts of the Meta developer site that every Meta platform (Facebook, Instagram) shares:
// the apps list, the create-app screens and the password dialog. See docs/facebook-flow.md.
import { suggestedAppName } from '@/lib/config'
import { all, button, enabled, field, labelled, labelledStart, norm, pageHas, unambiguous } from './dom'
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
  /** A second use case ticked at creation unless the user unticked the panel's box. */
  extra?: string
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

export function creationStep(flow: MetaFlow, page: PageContext): Step {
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
    const extra = page.option ? flow.extra : undefined
    const wanted = [flow.useCase.card, ...(extra ? [extra] : [])]
    // Cards show no ticked state, so count our presses; the page's "N use cases added" counts all.
    const ticked = (card: HTMLElement | undefined) => !!card && (page.pressed(card.innerText)?.count ?? 0) % 2 === 1
    const added = Number(document.body.innerText.match(/(\d+) use cases? added/)?.[1] ?? 0)
    const only = wanted.map((name) => `"${name}"`).join(' and ')
    if (next && enabled(next) && (!extra || added >= wanted.length)) {
      return click('use-case-next', flow.part, 'Continue', 'Click Next.', next, {
        note: `Only ${only} should be ticked.`,
        autoRule: nextRule(extra ? 'use-case-extra' : 'use-case')
      })
    }
    const card = labelled('[role="button"]', flow.useCase.card)
    if (!card) {
      const filter = labelledStart('input[type="radio"]', flow.useCase.filter)
      return click('use-case-filter', flow.part, 'Choose what the app does', `Click "${flow.useCase.filter}".`, filter, { autoRule: wizard() })
    }
    const second = extra ? labelled('[role="button"]', extra) : undefined
    // The first card, unless it is already ticked.
    if (!ticked(card) && !(added && !ticked(second))) {
      return click('use-case', flow.part, 'Choose what the app does', `Click "${flow.useCase.card}".`, card, { autoRule: wizard() })
    }
    if (second && !ticked(second)) {
      return click('use-case-extra', flow.part, 'Add the second one', `Click "${extra}" too.`, second, { autoRule: wizard() })
    }
    return click('use-case', flow.part, 'Choose what the app does', `Click "${flow.useCase.card}".`, card, { autoRule: wizard() })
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


/** An app this guide made before is carried on with, not duplicated. */
function existingApp(flow: MetaFlow, page: PageContext): Step | undefined {
  if (page.skipped('new-app')) return undefined
  const name = norm(suggestedAppName(NAME_LIMIT))
  const ours = all('a[href*="/dashboard"]').filter((el) => norm(el.innerText).startsWith(name))
  const skip = { key: 'new-app', label: 'Make a new app instead' }
  if (ours.length === 1) {
    return click('open-app', flow.part, 'Use the app you already have', 'Click your app in the list.', ours[0], {
      skip,
      autoRule: { delay: 5000 }
    })
  }
  if (ours.length) {
    return click('pick-app', flow.part, 'Your turn: choose your app', `You have ${ours.length} apps with our name. Click the one you use.`, undefined, {
      kind: 'manual',
      skip
    })
  }
  return undefined
}

/** The list can arrive after the buttons: apps are counted but not shown yet. */
function listLoading() {
  const count = Number(document.body.innerText.match(/All Apps \((\d+)\)/)?.[1] ?? 0)
  return count > 0 && !all('a[href*="/apps/"]').some((el) => /\/apps\/\d+/.test(el.getAttribute('href') ?? ''))
}

/** The first screens of Meta's developer site, shared by every Meta platform. */
export function startStep(path: string, flow: MetaFlow, page: PageContext): Step | undefined {
  if (path === '/apps') {
    const reuse = existingApp(flow, page)
    if (reuse) return reuse
    const create = button('Create App')
    if (!create) return waiting(flow.part)
    return click('start', flow.part, 'Start a new app', 'Click "Create App".', create, {
      note: 'Already made your app? Click it in the list instead.',
      // Someone with an app already may prefer it, so allow time to stop.
      // Never by itself while the list is still empty: ours may be on it.
      autoRule: unambiguous('Create App') && !listLoading() ? { delay: 3000 } : undefined
    })
  }
  if (path.startsWith('/apps/creation')) return creationStep(flow, page)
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
