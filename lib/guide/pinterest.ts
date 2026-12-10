// Pinterest developer portal. Only the screens seen on the real site are written in detail; see docs/pinterest-flow.md.
import { button, pageHas } from './dom'
import { advance, click, waiting } from './helpers'
import type { PageContext, PlatformGuide, Step } from './types'

const ORIGIN = 'https://developers.pinterest.com'
const APPS = `${ORIGIN}/apps/`
const BUSINESS = 'https://www.pinterest.com/business/create/'
const [ACCOUNT, APP] = [1, 2]

const manual = (id: string, part: number, title: string, instruction: string, more?: Partial<Step>): Step => ({
  id,
  part,
  kind: 'manual',
  title: `Your turn: ${title}`,
  instruction,
  ...more
})

function accountStep(): Step {
  if (pageHas('this is your personal account')) {
    return manual('business', ACCOUNT, 'get a business account', 'Pinterest gives keys only to a free business account. Open the page below and press "Continue" there.', {
      note: 'To leave your personal account as it is, choose "Or log out and create a new account" there. When you are done, come back with "Open Pinterest".',
      links: [{ label: 'Get a free business account', url: BUSINESS }]
    })
  }
  if (!pageHas('Create your new developer account')) return waiting(ACCOUNT)
  return manual('terms', ACCOUNT, 'finish your developer account', 'Verify your email and agree to the Developer Terms on this page.')
}

function resolve(page: PageContext): Step {
  const path = page.url.pathname.replace(/\/+$/, '')
  if (path === '/account-setup') return accountStep()
  const connect = button('Connect app')
  if (connect) return click('connect', APP, 'Ask for your app', 'Click "Connect app" and fill in the form.', connect, { kind: 'manual' })
  if (!path) return advance('home', ACCOUNT, 'Go to your apps', 'Open "My apps" to continue.', 'Open my apps', APPS)
  return { id: 'elsewhere', part: APP, kind: 'info', title: 'Go to your apps', instruction: 'Open "My apps" to continue.', links: [{ label: 'Open my apps', url: APPS }] }
}

export const pinterest: PlatformGuide = {
  id: 'pinterest',
  name: 'Pinterest',
  startUrl: `${ORIGIN}/`,
  // Sign-in pages, also on country addresses such as in.pinterest.com.
  isLoginPage: (url) => /(^|\.)pinterest\.[a-z.]+$/.test(url.hostname) && url.hostname !== 'developers.pinterest.com' && /^\/(login|signup|business\/create)/.test(url.pathname),
  keyLabels: { id: 'App ID', secret: 'App secret key' },
  parts: ['Business account', 'Ask for the app', 'Allow posting', 'Get your keys'],
  startNote: 'You need a free Pinterest business account. Pinterest checks every new app before giving its keys, and posting publicly needs a second approval.',
  finishedNote: { title: 'Before your first post', text: 'Pins cannot be published until Pinterest upgrades your app: on "My apps", press "Upgrade" and send a short video of connecting your account.' },
  resolve
}
