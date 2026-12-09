import { facebook } from '@/lib/guide/facebook'
import { runGuide } from '@/lib/guide/content'

export default defineContentScript({
  matches: ['*://developers.facebook.com/*'],
  main: (ctx) => runGuide(ctx, facebook)
})
