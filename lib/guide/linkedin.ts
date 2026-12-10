// LinkedIn steps (personal profile): developer apps, ending with a Client ID and Primary Client Secret.
// See docs/linkedin-flow.md for what was observed and what was not.
import { callbackUrl, config, suggestedAppName } from '@/lib/config'
import { all, button, enabled, labelsOf, nearby, norm, pageHas, textElement, unambiguous, visible } from './dom'
import { advance, click, waiting, wizard } from './helpers'
import { LOGO } from './logo'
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

const logoInput = () => document.querySelector<HTMLInputElement>('input#appLogoImageUpload, input[type="file"]') ?? undefined
/** A file sits in the box, or LinkedIn's uploader shows a preview of it. */
const logoChosen = () => !!logoInput()?.files?.length || !!logoInput()?.closest('[class*="image-uploader"]')?.querySelector('img')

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
      note: 'LinkedIn requires a company page to create an app, even to post to your personal profile. Choose one you manage yourself, because its admin has to verify the app. LinkedIn cannot change it later.',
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
  const file = logoInput()
  if (!logoChosen() && !page.skipped('logo')) {
    return {
      id: 'logo',
      part: CREATE,
      kind: 'click',
      title: 'Add a logo',
      instruction: 'Click "Upload a logo" and choose a square picture from your computer.',
      note: `With "Click for me" on, the extension adds the ${config.appName} logo. People see it when they connect their LinkedIn.`,
      target: logoTarget(),
      upload: file && { input: file, ...LOGO },
      skip: { key: 'logo', label: 'The logo is there: next' },
      autoRule: file ? wizard() : undefined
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

/**
 * The redirect addresses block of the Auth tab (seen on the real page). Viewing: a heading, the addresses as text, and a
 * pencil button (labelled "Edit …"). Editing: each address in a box labelled "redirect URL", a button "Add redirect URL",
 * and Cancel / Update.
 */
function redirectStep(id: string): Step {
  const heading = textElement('Authorized redirect URLs for your app')
  if (!heading) return waiting(CONNECT)
  // The block that holds the pencil (viewing) or Update / Cancel (editing). The addresses and "Add redirect URL" sit in a smaller
  // container inside it, so climbing only until a button shows up would stop too low and miss Update.
  const block = nearby(
    heading,
    (root) =>
      all('button', root).some((el) => labelsOf(el).some((l) => l.startsWith('edit')) || ['update', 'cancel'].includes(norm(el.innerText)))
        ? root
        : undefined,
    9
  )
  const boxes = block ? (all('input', block) as HTMLInputElement[]).filter((el) => labelsOf(el).some((l) => l.includes('redirect url')) && !labelsOf(el).some((l) => l.includes('delete'))) : []
  if (boxes.some((el) => el.value.trim() === CALLBACK_URL)) {
    return click('redirect-save', CONNECT, 'Save it', 'Click "Update".', button('Update', block), {
      autoRule: block && unambiguous('Update') ? wizard('redirect') : undefined
    })
  }
  if (!boxes.length && pageHas(CALLBACK_URL)) {
    return { id: 'redirect-done', part: CONNECT, kind: 'info', title: `Connected to ${config.appName}`, instruction: 'The address is saved.' }
  }
  // A wrong address for this same connection (a typo, or the main domain without the subdomain) is replaced, not kept beside ours.
  const wrong = boxes.find((el) => el.value.trim().endsWith(new URL(CALLBACK_URL).pathname) && el.value.trim() !== CALLBACK_URL)
  const empty = wrong ?? boxes.find((el) => !el.value.trim())
  if (empty) {
    return {
      id: 'redirect',
      part: CONNECT,
      kind: 'type',
      title: `Connect to ${config.appName}`,
      instruction: wrong ? 'The address in the highlighted box is not the right one. Replace it with this address.' : 'Copy this address and paste it in the highlighted box.',
      note: 'This is the address LinkedIn sends people back to after they connect.',
      target: empty,
      field: empty,
      fill: { label: 'Redirect URL', value: CALLBACK_URL },
      copyFirst: ['linkedin:redirect'],
      autoRule: wizard()
    }
  }
  // With no address saved, LinkedIn shows "+ Add redirect URL" right away and no pencil: that button is the way in.
  const add = block && button('Add redirect URL', block)
  if (boxes.length || add) {
    return click('redirect-add', CONNECT, `Connect to ${config.appName}`, 'Click "Add redirect URL".', add, {
      autoRule: add ? wizard() : undefined
    })
  }
  const edit = block && all('button', block).find((el) => labelsOf(el).some((l) => l.startsWith('edit')))
  const saved = norm((block as HTMLElement | undefined)?.innerText).includes(norm(new URL(CALLBACK_URL).pathname))
  return click('redirect-open', CONNECT, `Connect to ${config.appName}`, 'Click the pencil next to "Authorized redirect URLs for your app".', edit ?? heading, {
    note: saved ? `The saved address is not the one ${config.appName} needs. The guide corrects it.` : undefined,
    links: [{ label: 'Open the Auth tab', url: appPage(id, 'auth') }],
    autoRule: edit ? wizard() : undefined
  })
}

/**
 * Client ID and Primary Client Secret on the Auth tab (seen on the real page): each is a labelled row ("Client ID:",
 * "Primary Client Secret:") holding a box. The secret's box is a password box, but its value is the real secret, so it
 * can be read without pressing "Show".
 */
function authKeys() {
  const row = (name: string) => {
    // The words also appear elsewhere (the app's header says "Client ID:" too), so take the first one that sits in a row with a box.
    const labels = all('label, span, div').filter((el) => norm(el.innerText).replace(/:$/, '') === norm(name))
    for (const label of labels) {
      const input = nearby(label, (root) => root.querySelector<HTMLInputElement>('input') ?? undefined, 2)
      // The whole row is what gets highlighted, so the tag goes beside it and covers no label.
      const rowEl = nearby(label, (root) => (root.querySelector('input') ? (root as HTMLElement) : undefined), 2)
      if (input) return { label, row: rowEl, value: input.value.trim() }
    }
    return { label: labels[0], row: undefined, value: '' }
  }
  const id = row('Client ID')
  const secret = row('Primary Client Secret')
  return {
    appId: /^[a-z0-9]{8,}$/i.test(id.value) ? id.value : '',
    secret: secret.value.length >= 8 && !/\s/.test(secret.value) && !/^[•●*]+$/.test(secret.value) ? secret.value : undefined,
    label: secret.label,
    row: secret.row,
    idRow: id.row
  }
}

function keysStep(page: PageContext): Step {
  const { appId, secret, label, row, idRow } = authKeys()
  if (!label) return waiting(KEYS)
  if (appId && secret) {
    return { id: 'done', part: KEYS, kind: 'info', title: 'All done', instruction: 'Saving your keys…', keys: { appId, secret }, target: row ?? label, tag: 'Reading your keys…' }
  }
  // The boxes could not be read: the user copies them. The glow covers what is still missing: both rows (their common
  // container) when the Client ID is missing, as the panel then asks for both.
  const press = page.pressed('Copy')
  const both = !appId && row && idRow ? nearby(row, (root) => (root.contains(idRow) ? (root as HTMLElement) : undefined), 4) : undefined
  const target = !appId ? both ?? idRow ?? row ?? label : row ?? label
  return {
    id: 'paste-secret',
    part: KEYS,
    kind: 'manual',
    title: 'Your turn: copy your keys',
    instruction: appId
      ? 'Copy the Primary Client Secret on the page, then paste it in the box below.'
      : 'Copy the Client ID and the Primary Client Secret on the page, then paste them in the boxes below.',
    target,
    tag: appId ? 'Your turn: copy this' : 'Your turn: copy both',
    askSecret: { spot: !!press?.copiedSince },
    keys: { appId }
  }
}

function resolve(page: PageContext): Step {
  const path = page.url.pathname.replace(/\/+$/, '')
  if (!path.startsWith('/developers')) {
    // Only LinkedIn's home pages are left by themselves; any other page (a consent screen, a profile) is the user's own business.
    if (path === '' || path.startsWith('/feed')) {
      return advance('elsewhere', CREATE, 'Go to your apps', 'Open the LinkedIn developer apps page to continue.', 'Open my apps', APPS)
    }
    return {
      id: 'elsewhere',
      part: CREATE,
      kind: 'info',
      title: 'Go to your apps',
      instruction: 'Open the LinkedIn developer apps page to continue.',
      links: [{ label: 'Open my apps', url: APPS }]
    }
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
    note: 'LinkedIn requires a company page to create an app, even to post to your personal profile. Have one you manage ready, or create a free one first.',
    links: [{ label: 'Create a company page', url: `${ORIGIN}/company/setup/new` }],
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
