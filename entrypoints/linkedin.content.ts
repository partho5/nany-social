import { runGuide } from '@/lib/guide/content'
import { linkedin } from '@/lib/guide/linkedin'

export default defineContentScript({
  matches: ['*://www.linkedin.com/*'],
  main: (ctx) => runGuide(ctx, [linkedin])
})
