// LinkedIn steps (personal profile): developer apps, ending with a Client ID and Primary Client Secret.
// See docs/linkedin-flow.md for what was observed and what was not.
import { callbackUrl, config, suggestedAppName } from '@/lib/config'
import { all, button, enabled, labelsOf, nearby, norm, pageHas, textElement, unambiguous, visible } from './dom'
import { advance, click, waiting, wizard } from './helpers'
import type { PageContext, PlatformGuide, Step } from './types'

const ORIGIN = 'https://www.linkedin.com'
const APPS = `${ORIGIN}/developers/apps`
const CALLBACK_URL = callbackUrl('linkedin')
const PRIVACY_URL = config.privacyUrl
const NAME_LIMIT = 50

const CREATE = 1
const VERIFY = 2
const PRODUCTS = 3
const CONNECT = 4
const KEYS = 5

/** The two products personal posting needs; both are added at once, with no waiting for LinkedIn. */
const PRODUCT_NAMES = ['Share on LinkedIn', 'Sign In with LinkedIn using OpenID Connect']

const appPage = (id: string, tab: string) => `${APPS}/${id}/${tab}`

/** A box found by its placeholder or label, since LinkedIn's labels are not tied to the boxes. */
const box = (part: string) =>
  all('input').find((el) => [(el as HTMLInputElement).placeholder, ...labelsOf(el)].some((text) => norm(text).includes(norm(part)))) as
    | HTMLInputElement
    | undefined

const logoChosen = () => !![...document.querySelectorAll<HTMLInputElement>('input[type="file"]')].some((el) => el.files?.length)

/** What the user clicks to pick a logo: the real file box is hidden, so find the visible button or label. */
function logoTarget() {
  const found = all('button, [role="button"], label, a, span, div').filter((el) => norm(el.innerText) === 'upload a logo')
  return found.find((el) => !found.some((other) => other !== el && el.contains(other)))
}

/** The terms box on the create form. LinkedIn may hide the box itself and show only its label, so it is found by its label. */
const termsInput = () =>
  [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((el) =>
    labelsOf(el).some((l) => l.includes('i have read and agree'))
  )

/** What to click to tick it: its label (LinkedIn makes the box itself see-through), otherwise the box. */
function termsTarget(input: HTMLInputElement) {
  return [...(input.labels ?? [])].find(visible) ?? (visible(input) ? input : input.parentElement) ?? undefined
}

/** LinkedIn's company search box. After a company is picked it is hidden, and a card with the company's name takes its place. */
const companyBox = () => document.querySelector<HTMLInputElement>('#associateCompanyTypeaheadInput, input[role="combobox"]') ?? undefined
const companyChosen = () => {
  const box = companyBox()
  return !!box && !visible(box)
}

function createStep(page: PageContext): Step {
  const name = box('app name')
  const privacy = box('Begin with http')
  const create = button('Create app')
  const pageBox = companyBox()
  if (!name || !privacy || !pageBox || !create) return waiting(CREATE)

  // Ticked first, as soon as the form is there: everyone who wants API posting accepts these terms.
  const terms = termsInput()
  if (terms && !terms.checked) {
    return click('terms', CREATE, 'Accept the terms', 'Tick "I have read and agree to these terms".', termsTarget(terms), {
      autoRule: { repeatable: true, needsTerms: true }
    })
  }
  if (!name.value.trim()) {
    return {
      id: 'app-name',
      part: CREATE,
      kind: 'type',
      title: 'Name your app',
      instruction: 'Type a name for your app in the highlighted box.',
      note: `For example: ${suggestedAppName(NAME_LIMIT)}.`,
      target: name,
      field: name,
      autoFill: suggestedAppName(NAME_LIMIT)
    }
  }
  if (!companyChosen()) {
    return {
      id: 'linkedin-page',
      part: CREATE,
      kind: 'type',
      title: 'Choose your company page',
      instruction: 'Start typing your company name in the highlighted box, then click your company page in the list.',
      note: 'LinkedIn needs a company page for every app, and cannot change it later. It cannot be your personal profile.',
      target: pageBox,
      // The hint right above the box (it cannot be undone) must stay readable.
      tagLift: 30,
      links: [{ label: 'I have no company page: create one', url: `${ORIGIN}/company/setup/new` }]
    }
  }
  if (!privacy.value.trim()) {
    return {
      id: 'privacy',
      part: CREATE,
      kind: 'type',
      title: 'Add the privacy policy link',
      instruction: 'Copy this link and paste it in the highlighted box.',
      target: privacy,
      field: privacy,
      fill: { label: 'Privacy policy URL', value: PRIVACY_URL },
      copyFirst: ['linkedin:privacy'],
      autoRule: wizard()
    }
  }
  if (!logoChosen()) {
    return {
      id: 'logo',
      part: CREATE,
      kind: 'click',
      title: 'Your turn: choose a logo',
      instruction: 'Click "Upload a logo" and choose a square picture from your computer.',
      note: 'People see this logo when they connect their LinkedIn. At least 100 pixels wide.',
      target: logoTarget()
    }
  }
  return click('create', CREATE, 'Create your app', 'Check the details, then click "Create app".', create, {
    note: 'LinkedIn creates your app and opens its page.',
    autoRule: unambiguous('Create app') && enabled(create) ? { repeatable: true, delay: 3000, needsTerms: true } : undefined
  })
}

/** LinkedIn wants a company page admin to confirm the app; for most people that is themselves. */
function verifyStep(id: string): Step {
  if (pageHas('Verified:')) return advance('verified', VERIFY, 'Your app is verified', 'LinkedIn has confirmed your app.', 'Next: add the products', appPage(id, 'products'))
  const verify = button('Verify') ?? button('Generate URL')
  return {
    id: 'verify',
    part: VERIFY,
    kind: verify ? 'click' : 'manual',
    title: 'Your turn: verify your app',
    instruction: verify
      ? `Click "${verify.innerText.trim()}" and follow LinkedIn's steps. A company page admin has to confirm it.`
      : 'In "LinkedIn Page", follow the steps to verify the app. A company page admin has to confirm it.',
    note: 'If you manage the company page yourself, this takes a minute. The guide carries on when LinkedIn shows "Verified".',
    target: verify,
    links: [{ label: 'It is already verified: next', url: appPage(id, 'products') }]
  }
}

/** The text of the "Added products" part of the Products tab, without the "Available products" part. */
const addedProducts = () => {
  const text = document.body.innerText
  const from = text.indexOf('Added products')
  const to = text.indexOf('Available products')
  return from < 0 ? '' : text.slice(from, to < 0 ? undefined : to)
}

/** LinkedIn's "Request access to <product>" pop-up, when open: its heading, and what is inside it. */
function productDialog() {
  const heading = all('h1, h2, h3, [role="heading"]').find((el) => norm(el.innerText).startsWith('request access to '))
  if (!heading) return undefined
  const root = nearby(heading, (el) => (button('Request access', el) ? el : undefined), 8)
  if (!root) return undefined
  const product = heading.innerText.trim().replace(/^request access to /i, '')
  const box = [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')][0]
  return { product, root, box, submit: button('Request access', root), cancel: button('Cancel', root) }
}

function productsStep(id: string): Step {
  const dialog = productDialog()
  if (dialog) {
    // Not one of our two products (the user opened another): close it.
    if (!PRODUCT_NAMES.some((name) => norm(name) === norm(dialog.product))) {
      return click('product-other', PRODUCTS, 'Close this pop-up', `This is not a product ${config.appName} needs. Click "Cancel".`, dialog.cancel, { kind: 'manual' })
    }
    // LinkedIn usually ticks the terms box already; tick it only when it is not.
    if (dialog.box && !dialog.box.checked) {
      return click('product-terms', PRODUCTS, 'Accept the terms', 'Tick "I have read and agree to these terms".', termsTarget(dialog.box), {
        autoRule: { repeatable: true, needsTerms: true }
      })
    }
    return click('product-confirm', PRODUCTS, `Add "${dialog.product}"`, 'Click "Request access" in the pop-up.', dialog.submit, {
      autoRule: dialog.submit ? { repeatable: true, needsTerms: true } : undefined
    })
  }
  if (!pageHas('Added products') && !pageHas('Available products')) return waiting(PRODUCTS)
  const added = norm(addedProducts())
  const missing = PRODUCT_NAMES.find((name) => !added.includes(norm(name)))
  if (!missing) {
    return advance('products-done', PRODUCTS, 'Products added', 'Both products are on your app.', 'Next: connect to ' + config.appName, appPage(id, 'auth'))
  }
  const heading = textElement(missing)
  const request = heading && nearby(heading, (root) => button('Request access', root), 6)
  // One step per product, so the second is done by itself too.
  return click(`product-${PRODUCT_NAMES.indexOf(missing)}`, PRODUCTS, `Add "${missing}"`, `Click "Request access" under "${missing}".`, request, {
    note: 'LinkedIn then asks you to confirm in a pop-up. The extension does that too.',
    autoRule: request ? { repeatable: true, needsTerms: true } : undefined
  })
}

/** Elements, in page order, that come after `anchor`. */
const following = <T extends Element>(anchor: Element, list: T[]) =>
  list.filter((el) => anchor.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)

function redirectStep(id: string): Step {
  const input = box('redirect')
  // Typed in, not saved yet: the box still holds the address.
  if (input && input.value.trim() === CALLBACK_URL) {
    return click('redirect-save', CONNECT, 'Save it', 'Click "Update".', button('Update'), {
      autoRule: unambiguous('Update') ? wizard('redirect') : undefined
    })
  }
  if (pageHas(CALLBACK_URL)) {
    return { id: 'redirect-done', part: CONNECT, kind: 'info', title: `Connected to ${config.appName}`, instruction: 'The address is saved.' }
  }
  if (input) {
    return {
      id: 'redirect',
      part: CONNECT,
      kind: 'type',
      title: `Connect to ${config.appName}`,
      instruction: 'Copy this address and paste it in the highlighted box.',
      note: 'This is the address LinkedIn sends people back to after they connect.',
      target: input,
      field: input,
      fill: { label: 'Add redirect URL', value: CALLBACK_URL },
      copyFirst: ['linkedin:redirect'],
      autoRule: wizard()
    }
  }
  const heading = textElement('Authorized redirect URLs for your app')
  const edit = heading && following(heading, all('button, [role="button"]')).find((el) => /edit|pencil|add/i.test(`${el.getAttribute('aria-label')} ${el.innerText}`))
  return click('redirect-open', CONNECT, `Connect to ${config.appName}`, 'Click the pencil next to "Authorized redirect URLs for your app".', edit ?? heading, {
    links: [{ label: 'Open the Auth tab', url: appPage(id, 'auth') }],
    autoRule: edit ? { repeatable: true } : undefined
  })
}

/** Client ID and Primary Client Secret as shown on the Auth tab. */
function authKeys() {
  const idLabel = textElement('Client ID')
  const secretLabel = textElement('Primary Client Secret')
  // Look only inside the label's own row: once the search reaches a container that also holds the
  // other label, a value found there could belong to the other key.
  const valueNear = (label: Element | undefined, other: Element | undefined, ok: (v: string) => boolean) =>
    label &&
    nearby(
      label,
      (root) => {
        if (other && root.contains(other)) return ''
        return [...root.querySelectorAll<HTMLElement>('input, span, div, p')]
          .map((el) => ((el as HTMLInputElement).value ?? el.textContent ?? '').trim())
          .find((v) => ok(v))
      },
      4
    )
  const appId = valueNear(idLabel, secretLabel, (v) => /^(?=.*\d)[a-z0-9]{10,20}$/i.test(v)) ?? ''
  const secret = valueNear(secretLabel, idLabel, (v) => v.length >= 12 && /\d/.test(v) && !/^[•●*\s]+$/.test(v) && !/\s/.test(v) && !/client/i.test(v))
  return { appId, secret, label: secretLabel }
}

function keysStep(page: PageContext): Step {
  const { appId, secret, label } = authKeys()
  if (!label) return waiting(KEYS)
  if (appId && secret) {
    return { id: 'done', part: KEYS, kind: 'info', title: 'All done', instruction: 'Saving your keys…', keys: { appId, secret } }
  }
  const eye = label && nearby(label, (root) => all('button, [role="button"]', root).find((el) => /show|reveal|eye|visib/i.test(`${el.getAttribute('aria-label')} ${el.getAttribute('title')} ${el.innerText}`)), 4)
  const press = page.pressed('Show')
  if (!appId || press?.copiedSince || (press && press.ago > 2500)) {
    return {
      id: 'paste-secret',
      part: KEYS,
      kind: 'manual',
      title: 'Your turn: copy your keys',
      instruction: appId
        ? 'Copy the Primary Client Secret on the page, then paste it in the box below.'
        : 'Copy the Client ID and the Primary Client Secret on the page, then paste them in the boxes below.',
      target: label,
      tag: 'Your turn: copy this',
      askSecret: { spot: !!press?.copiedSince },
      keys: { appId }
    }
  }
  return click('show-secret', KEYS, 'Get your keys', 'Click the eye next to "Primary Client Secret" to show it.', eye ?? label, {
    kind: 'click',
    keys: { appId },
    note: 'LinkedIn may ask for your password.'
  })
}

function resolve(page: PageContext): Step {
  const path = page.url.pathname.replace(/\/+$/, '')
  if (!path.startsWith('/developers')) {
    return advance('elsewhere', CREATE, 'Go to your apps', 'Open the LinkedIn developer apps page to continue.', 'Open my apps', APPS)
  }
  if (path === '/developers/apps/new') return createStep(page)
  const [, id = '', tab = ''] = path.match(/^\/developers\/apps\/(\d+)(?:\/(\w+))?/) ?? []
  if (id) {
    if (tab === 'products') return productsStep(id)
    if (tab === 'auth') {
      // The address first, then the keys: the final screen appears as soon as the keys are read.
      const redirect = redirectStep(id)
      return redirect.id === 'redirect-done' ? keysStep(page) : redirect
    }
    if (tab === 'settings' || tab === '') return verifyStep(id)
    return advance('to-settings', VERIFY, 'Open your app', 'Open your app’s settings.', 'Open settings', appPage(id, 'settings'))
  }
  const create = button('Create app')
  if (!create) return waiting(CREATE)
  return click('start', CREATE, 'Start a new app', 'Click "Create app".', create, {
    note: 'Already made your app? Click it in the list instead.',
    autoRule: unambiguous('Create app') ? { delay: 3000 } : undefined
  })
}

export const linkedin: PlatformGuide = {
  id: 'linkedin',
  name: 'LinkedIn Personal',
  startUrl: `${APPS}`,
  isLoginPage: (url) => url.hostname === 'www.linkedin.com' && /^\/(login|uas|checkpoint|signup)/.test(url.pathname),
  keyLabels: { id: 'Client ID', secret: 'Primary Client Secret' },
  parts: ['Create the app', 'Verify the app', 'Add the products', `Connect to ${config.appName}`, 'Get your keys'],
  terms: {
    label: "I accept LinkedIn's API terms, create the app for me",
    links: [{ label: 'API Terms of Use', url: `${ORIGIN}/legal/l/api-terms-of-use` }],
    acceptedByDefault: true
  },
  resolve
}
