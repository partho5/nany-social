import { facebook } from '@/lib/guide/facebook'
import { instagram } from '@/lib/guide/instagram'
import { runGuide } from '@/lib/guide/content'
import { threads } from '@/lib/guide/threads'

// One script for Meta's developer site, because two scripts on one page would both answer the panel.
// The panel names the platform in each message.
export default defineContentScript({
  matches: ['*://developers.facebook.com/*'],
  main: (ctx) => runGuide(ctx, [facebook, instagram, threads])
})
