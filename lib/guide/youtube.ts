// YouTube steps: Google Cloud console, ending with an OAuth Client ID and Secret.
// See docs/youtube-flow.md for what was observed and what was not.
import { callbackUrl, config, homeUrl, siteDomain, suggestedAppName } from '@/lib/config'
import { all, button, buttons, enabled, field, labelledStart, nearby, norm, pageHas, textElement, unambiguous } from './dom'
import { advance, click, nextRule, waiting, wizard } from './helpers'
import type { PageContext, PlatformGuide, Step } from './types'

const ORIGIN = 'https://console.cloud.google.com'
const CALLBACK_URL = callbackUrl('youtube')
const PROJECT = 1
const API = 2
const SCREEN = 3
const KEYS = 4

const PROJECT_LIMIT = 30
const projectName = () => suggestedAppName(PROJECT_LIMIT)

const at = (id: string, path: string) => `${ORIGIN}/${path}${path.includes('?') ? '&' : '?'}project=${id}`

/**
 * The project the guide just created. Google keeps showing the previous project after "Create",
 * so without this the guide would take that for "no project yet" and create another one.
 * Kept in the page's own storage for a day; it holds nothing secret.
 */
interface Made {
  id: string
  name: string
  at: number
}
const MADE = 'nany-social:youtube-project'
const DAY = 24 * 60 * 60 * 1000
const STILL_CREATING = 90_000
/** A project the guide began creating this long ago is not waited for any more. */
const RECENT = 10 * 60_000

function recall(): Made | undefined {
  try {
    const made = JSON.parse(localStorage.getItem(MADE) ?? '') as Made
    return Date.now() - made.at < DAY ? made : undefined
  } catch {
    return undefined
  }
}
const remember = (made: Made) => localStorage.setItem(MADE, JSON.stringify(made))
const forget = () => localStorage.removeItem(MADE)

/**
 * Whether we are in the guide's project: its ID is in the address, or its name is in the tab title.
 * Google shortens long names in the title ("Nany Social auto pu…"), so a shortened name counts too.
 */
function inOurProject(projectId: string | null, made?: Made) {
  if (made && projectId === made.id) return true
  const parts = document.title.split(' – ')
  return [projectName(), made?.name].some(
    (name) =>
      !!name &&
      parts.some((part) => part === name || (part.endsWith('…') && part.length > 6 && name.startsWith(part.slice(0, -1))))
  )
}

const pageLoaded = () => /–.*Google Cloud/.test(document.title)

/** The element holding exactly this text and nothing wrapped around it, so the click lands on the option itself. */
function innermost(text: string) {
  const found = all('[role="option"], mat-option, li, span, div').filter((el) => norm(el.textContent) === norm(text))
  return found.find((el) => !found.some((other) => other !== el && el.contains(other)))
}

/** Elements, in page order, that come after `anchor`. */
const following = <T extends Element>(anchor: Element, list: T[]) =>
  list.filter((el) => anchor.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)

const SECRET = /GOCSPX-[A-Za-z0-9_-]{20,}/
const CLIENT_ID = /\d+-[a-z0-9]+\.apps\.googleusercontent\.com/

/** Text in a container, including what sits in boxes. */
const textOf = (root: Element) =>
  `${(root as HTMLElement).innerText ?? ''} ${[...root.querySelectorAll('input, textarea')]
    .map((el) => (el as HTMLInputElement).value)
    .join(' ')}`

/** True when an email address is on show in this element (a chosen drop-down value or a typed-in chip). */
const hasEmail = (el: Element) => /[^\s@]+@[^\s@]+\.[^\s@]+/.test((el as HTMLElement).innerText ?? '')

/** Walks up from an element until its container also holds a Client ID. */
const idNear = (from: Element) => nearby(from, (root) => textOf(root).match(CLIENT_ID)?.[0], 10)

/**
 * Google shows the secret once, in the pop-up after "Create". The pop-up is found
 * by its content, not its tag, so a different pop-up design still works.
 */
function createdKeys(): { appId: string; secret?: string } | undefined {
  // On a key's own page a new secret is not written out: only the label of its "Copy" button holds it (seen on the real site).
  const copy = document.querySelector<HTMLElement>('[aria-label*="GOCSPX-"]') ?? undefined
  const secret = textOf(document.body).match(SECRET)?.[0] ?? copy?.getAttribute('aria-label')?.match(SECRET)?.[0]
  if (secret) {
    const holder = [...document.querySelectorAll<HTMLElement>('div, span, p, td, input, textarea')]
      .filter((el) => ((el as HTMLInputElement).value ?? el.textContent ?? '').includes(secret))
      .sort((a, b) => (a.textContent?.length ?? 0) - (b.textContent?.length ?? 0))[0]
    const from = holder ?? copy
    // A key's own page carries its Client ID in the address.
    return { appId: location.pathname.match(CLIENT_ID)?.[0] ?? (from && idNear(from)) ?? '', secret }
  }
  if (!pageHas('OAuth client created')) return undefined
  const heading = textElement('OAuth client created')
  return { appId: (heading && idNear(heading)) ?? '' }
}

function createdStep(): Step | undefined {
  const keys = createdKeys()
  if (!keys) return undefined
  if (keys.secret && keys.appId) {
    forget()
    return { id: 'done', part: KEYS, kind: 'info', title: 'All done', instruction: 'Saving your keys…', keys: { appId: keys.appId, secret: keys.secret } }
  }
  return {
    id: 'paste-secret',
    part: KEYS,
    kind: 'manual',
    title: 'Your turn: copy your keys',
    instruction: keys.appId
      ? 'Copy the Client secret from the pop-up, then paste it in the box below.'
      : 'Copy the Client ID and the Client secret from the pop-up, then paste them in the boxes below.',
    note: 'Google shows the secret only now. Do not close the pop-up before you have pasted it.',
    askSecret: { spot: false },
    keys: { appId: keys.appId }
  }
}

function projectCreateStep(page: PageContext): Step {
  const name = field('Project name')
  if (!name) return waiting(PROJECT)
  const want = projectName()
  // Google shows the project's ID under the name; it is how the new project is found again.
  const projectId = document.body.innerText.match(/Project ID:\s*([a-z][a-z0-9-]*[a-z0-9])/i)?.[1]
  if (projectId && name.value.trim()) remember({ id: projectId, name: name.value.trim(), at: Date.now() })
  // Google pre-fills "My Project 123". Replace it once; the user's own typing is kept.
  if (!page.unsaved('Project name') && name.value.trim() !== want) {
    return {
      id: 'project-name',
      part: PROJECT,
      kind: 'type',
      title: 'Name your project',
      instruction: 'Type a name for your project in the highlighted box.',
      note: `For example: ${want}`,
      target: name,
      field: name,
      autoFill: want
    }
  }
  const create = button('Create')
  return click('project-create', PROJECT, 'Create the project', 'Check the name, then click "Create".', create, {
    note: 'If "Create" stays grey, pick a Location in the box below the name.',
    // Created by itself only under the suggested name, after time to stop and write another.
    autoRule: name.value.trim() === want && create && enabled(create) && unambiguous('Create') ? { repeatable: true, delay: 5000 } : undefined
  })
}

function libraryStep(id: string): Step {
  const enable = button('Enable')
  if (enable) {
    return click('api-enable', API, 'Turn on YouTube', 'Click "Enable".', enable, {
      autoRule: unambiguous('Enable') ? wizard() : undefined
    })
  }
  if (button('Manage') || pageHas('API Enabled')) return apiOn(id)
  return waiting(API)
}

const apiOn = (id: string): Step =>
  advance('api-on', API, 'YouTube is on', 'Next: the sign-in screen people see.', 'Next: sign-in screen', at(id, 'auth/overview'))

function overviewStep(id: string): Step {
  const start = button('Get started')
  if (start) {
    return click('screen-start', SCREEN, 'Set up the sign-in screen', 'Click "Get started".', start, {
      note: 'Google asks a few questions, one screen at a time. The guide shows what to do on each.',
      autoRule: unambiguous('Get started') ? wizard() : undefined
    })
  }

  const next = button('Next')
  const ready = next && enabled(next)

  const agree = labelledStart('input[type="checkbox"]', 'I agree')
  if (agree) {
    if (!(agree as HTMLInputElement).checked) {
      return click('agree', SCREEN, 'Agree to the policy', 'Tick "I agree to the Google API Services User Data Policy".', agree, {
        note: 'Ticking this accepts Google\'s policy for apps that use Google data.',
        autoRule: { repeatable: true, needsTerms: true }
      })
    }
    return click('screen-create', SCREEN, 'Finish', 'Click "Create".', button('Create'), {
      autoRule: unambiguous('Create') ? { repeatable: true, delay: 3000, needsTerms: true } : undefined
    })
  }

  const contact = field('Email addresses')
  if (contact) {
    // "Next" is not grey when the box is empty, so only an address on show counts as done.
    const entered = nearby(contact, (root) => (hasEmail(root) ? true : undefined), 4)
    if (entered && ready) return click('contact-next', SCREEN, 'Continue', 'Click Next.', next, { autoRule: nextRule() })
    return {
      id: 'contact',
      part: SCREEN,
      kind: 'type',
      title: 'Your contact email',
      instruction: 'Type your email address in the highlighted box, then press Enter.',
      note: 'Google writes to this address if there is a problem with your app. Then click Next.',
      target: contact
    }
  }

  const external = labelledStart('input[type="radio"]', 'External')
  if (external) {
    if (!(external as HTMLInputElement).checked) {
      return click('external', SCREEN, 'Who can connect', 'Click "External".', external, { autoRule: wizard() })
    }
    return click('audience-next', SCREEN, 'Continue', 'Click Next.', next, { autoRule: ready ? nextRule('external') : undefined })
  }

  const name = field('App name')
  if (name) {
    if (!name.value.trim()) {
      return {
        id: 'screen-name',
        part: SCREEN,
        kind: 'type',
        title: 'Name your app',
        instruction: 'Type the app name in the highlighted box.',
        note: 'People see this name when they connect.',
        target: name,
        field: name,
        autoFill: config.appName
      }
    }
    const select = all('cfc-select')[0]
    // "Next" is not grey without it, so the guide must ask for the support email first.
    if (select && !hasEmail(select)) {
      return {
        id: 'support-email',
        part: SCREEN,
        kind: 'click',
        title: 'Your support email',
        instruction: 'Click the box "User support email" and choose your email address.',
        note: 'People can write to this address with questions. Then click Next.',
        target: select
      }
    }
    return click('name-next', SCREEN, 'Continue', 'Click Next.', next, { autoRule: ready ? nextRule() : undefined })
  }

  // Already set up (or a screen this guide does not know): go on to the details.
  if (pageHas('Branding') && !pageHas('Get started')) {
    return advance('screen-set', SCREEN, 'Sign-in screen is ready', 'Next: the details people see.', 'Next: sign-in details', at(id, 'auth/branding'))
  }
  return waiting(SCREEN)
}

const BRANDING_LABELS = ['Application home page', 'Application privacy policy link', 'Authorized domain 1']

function brandingStep(id: string, page: PageContext): Step {
  const name = field('App name')
  if (!name) return waiting(SCREEN)

  if (!name.value.trim()) {
    return {
      id: 'brand-name',
      part: SCREEN,
      kind: 'type',
      title: 'App name',
      instruction: 'Type the app name in the highlighted box.',
      target: name,
      field: name,
      autoFill: config.appName
    }
  }

  const fillStep = (stepId: string, label: string, title: string, value: string, note?: string): Step | undefined => {
    const input = field(label)
    if (!input || input.value.trim()) return undefined
    return {
      id: stepId,
      part: SCREEN,
      kind: 'type',
      title,
      instruction: 'Copy this and paste it in the highlighted box.',
      note,
      target: input,
      field: input,
      fill: { label, value },
      copyFirst: [`youtube:${stepId}`],
      autoRule: wizard()
    }
  }

  const home = fillStep('home', 'Application home page', 'Your home page', homeUrl(), 'Leave the logo empty: adding one makes Google review your app first.')
  if (home) return home

  const privacy = fillStep('privacy', 'Application privacy policy link', 'Privacy policy link', config.privacyUrl)
  if (privacy) return privacy

  const domainBoxes = all('input').filter((el) => labelsOfStart(el, 'authorized domain'))
  const hasDomain = domainBoxes.some((el) => norm((el as HTMLInputElement).value) === norm(siteDomain()))
  if (!hasDomain) {
    const empty = domainBoxes.find((el) => !(el as HTMLInputElement).value.trim()) as HTMLInputElement | undefined
    if (empty) {
      return {
        id: 'domain',
        part: SCREEN,
        kind: 'type',
        title: 'Allowed website',
        instruction: 'Copy this and paste it in the highlighted box.',
        note: 'Google only accepts links from websites listed here.',
        target: empty,
        field: empty,
        fill: { label: 'Authorized domain', value: siteDomain() },
        copyFirst: ['youtube:domain'],
        autoRule: wizard()
      }
    }
    const add = button('Add domain')
    return click('domain-add', SCREEN, 'Allowed website', 'Click "Add domain".', add, {
      note: `You will then type ${siteDomain()}.`,
      autoRule: unambiguous('Add domain') ? wizard() : undefined
    })
  }

  if (BRANDING_LABELS.some((label) => page.unsaved(label)) || page.unsaved('App name')) {
    return click('brand-save', SCREEN, 'Save it', 'Scroll down and click "Save".', button('Save'), {
      autoRule: unambiguous('Save') ? wizard('domain') : undefined
    })
  }
  return advance('brand-done', SCREEN, 'Details are saved', 'Next: who may connect.', 'Next: who may connect', at(id, 'auth/audience'))
}

const labelsOfStart = (el: Element, start: string) =>
  [...((el as HTMLInputElement).labels ?? [])].some((l) => norm(l.innerText).startsWith(start))

function audienceStep(id: string): Step {
  const confirm = button('Confirm')
  if (confirm && pageHas('production')) {
    return click('publish-confirm', SCREEN, 'Confirm', 'Click "Confirm".', confirm, { autoRule: { repeatable: true, after: 'publish' } })
  }
  const publish = button('Publish app')
  if (publish) {
    return click('publish', SCREEN, 'Let anyone connect', 'Click "Publish app".', publish, {
      note: 'Without this, only people on your test list can connect, and their access ends after 7 days. Google may show an "unverified app" notice until it reviews your app.',
      autoRule: unambiguous('Publish app') ? { repeatable: true, delay: 3000 } : undefined
    })
  }
  if (pageHas('In production') || button('Back to testing')) {
    return advance('audience-done', SCREEN, 'Anyone can connect', 'Next: create your keys.', 'Next: create keys', at(id, 'auth/clients/create'))
  }
  return waiting(SCREEN)
}

function clientFormStep(id: string): Step {
  if (!pageHas('Authorized redirect URIs')) {
    const option = innermost('Web application')
    if (option) {
      return click('type-web', KEYS, 'Choose the type', 'Click "Web application".', option.closest<HTMLElement>('[role="option"]') ?? option, {
        autoRule: wizard()
      })
    }
    const select = all('cfc-select')[0]
    return click('type-open', KEYS, 'Choose the type', 'Click the box "Application type".', select, { autoRule: select ? wizard() : undefined })
  }

  const heading = textElement('Authorized redirect URIs')!
  const box = following(heading, all('input')).find((el) => labelsOfStart(el, 'uris'))
  if (!box) {
    const add = following(heading, buttons('Add URI'))[0]
    return click('uri-add', KEYS, 'Add the address', 'Under "Authorized redirect URIs", click "Add URI".', add, {
      autoRule: add ? wizard() : undefined
    })
  }
  const input = box as HTMLInputElement
  if (input.value.trim() !== CALLBACK_URL) {
    return {
      id: 'callback',
      part: KEYS,
      kind: 'type',
      title: `Add the ${config.appName} address`,
      instruction: 'Copy this address and paste it in the highlighted box.',
      note: input.value.trim() ? 'The box must hold exactly this address.' : undefined,
      target: input,
      field: input,
      fill: { label: 'Redirect address', value: CALLBACK_URL },
      copyFirst: [`${id}:callback`],
      autoRule: input.value.trim() ? undefined : wizard()
    }
  }
  return click('client-create', KEYS, 'Create your keys', 'Click "Create".', button('Create'), {
    note: 'Google then shows your keys once. Keep this panel open.',
    autoRule: unambiguous('Create') ? { repeatable: true, delay: 3000 } : undefined
  })
}

function clientsStep(path: string): Step {
  // The pop-up with the secret is gone, or was never seen: a new secret is the way back.
  const add = button('Add secret') ?? button('Add Secret')
  if (add && !enabled(add)) {
    return {
      id: 'secret-full',
      part: KEYS,
      kind: 'manual',
      title: 'Your turn: make room for a new secret',
      instruction: 'Google allows two secrets. Click "Disable" next to the old one and delete it; "Add secret" then works again.',
      note: 'Anything still using that old secret stops working. If you saved it earlier, paste it below instead.',
      target: add,
      tag: 'Full: remove an old secret',
      askSecret: { spot: false },
      keys: { appId: path.match(CLIENT_ID)?.[0] ?? '' }
    }
  }
  if (add) {
    return click('secret-add', KEYS, 'Get a new secret', 'Click "Add secret".', add, {
      note: 'Google shows a secret only once, so the guide asks for a new one.',
      autoRule: unambiguous(add.innerText) ? wizard() : undefined
    })
  }
  return {
    id: 'client-open',
    part: KEYS,
    kind: 'info',
    title: 'Open your new keys',
    instruction: path === '/auth/clients' ? 'Click the name of the key you just made.' : 'Waiting for your keys.',
    note: 'Google shows the secret only once, when the key is made.'
  }
}

function resolve(page: PageContext): Step {
  const created = createdStep()
  if (created) return created
  // A first visit: Google wants its Cloud terms accepted before anything else.
  const agree = button('Agree and continue')
  if (agree) {
    return click('cloud-terms', PROJECT, "Your turn: accept Google's terms", 'Tick the box, choose your country if asked, then click "Agree and continue".', agree, {
      kind: 'manual'
    })
  }
  if (!pageLoaded()) return waiting(PROJECT)

  const path = page.url.pathname.replace(/\/+$/, '')
  if (path === '/projectcreate') return projectCreateStep(page)

  const id = page.url.searchParams.get('project')
  const made = recall()
  if (!id || !inOurProject(id, made)) {
    if (made && id !== made.id && Date.now() - made.at < RECENT) {
      return advance(
        'open-project',
        PROJECT,
        'Open your new project',
        'Google keeps you in your other project after creating one. Switching to the new one.',
        'Open the new project',
        at(made.id, 'home/dashboard')
      )
    }
    if (made && Date.now() - made.at < STILL_CREATING) {
      return {
        id: 'project-creating',
        part: PROJECT,
        kind: 'info',
        title: 'Google is creating your project',
        instruction: 'This takes a few seconds.',
        note: 'If this stays for long, reload the page.'
      }
    }
    forget()
    const url = `${ORIGIN}/projectcreate`
    return {
      id: 'new-project',
      part: PROJECT,
      kind: 'info',
      title: 'Start a new project',
      instruction: `Make a project just for ${config.appName}.`,
      note: `Already made one called "${projectName()}"? Choose it at the top of the page instead.`,
      links: [{ label: 'Create a project', url }],
      // Only from the console's home pages: pages like Manage resources are the user's own business.
      autoRule: ['/', '/welcome'].includes(path) || path.startsWith('/home') ? { link: url, delay: 3000 } : undefined
    }
  }

  if (path.startsWith('/apis/library/youtube.googleapis.com')) return libraryStep(id)
  if (path.startsWith('/apis/api/youtube.googleapis.com')) return apiOn(id)
  if (path.startsWith('/auth/overview')) return overviewStep(id)
  if (path.startsWith('/auth/branding')) return brandingStep(id, page)
  if (path.startsWith('/auth/audience')) return audienceStep(id)
  if (path.startsWith('/auth/clients/create')) return clientFormStep(id)
  if (path.startsWith('/auth/clients')) return clientsStep(path)

  const library = at(id, 'apis/library/youtube.googleapis.com')
  return advance('open-library', API, 'Turn on YouTube', 'Open the YouTube Data API page.', 'Open YouTube Data API', library)
}

export const youtube: PlatformGuide = {
  id: 'youtube',
  name: 'YouTube',
  startUrl: `${ORIGIN}/`,
  isLoginPage: (url) => url.hostname === 'accounts.google.com',
  keyLabels: { id: 'Client ID', secret: 'Client Secret' },
  parts: ['Create the project', 'Turn on YouTube', 'Set up the sign-in screen', `Create your keys`],
  terms: {
    // The owner's choice: people who connect YouTube accept these anyway, or they could not connect.
    acceptedByDefault: true,
    label: "I accept Google's terms, agree for me",
    links: [
      { label: 'API Services User Data Policy', url: 'https://developers.google.com/terms/api-services-user-data-policy' },
      { label: 'Google Cloud Terms', url: 'https://cloud.google.com/terms' }
    ]
  },
  resolve
}
