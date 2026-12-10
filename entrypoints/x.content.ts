import { runGuide } from '@/lib/guide/content'
import { x } from '@/lib/guide/x'

export default defineContentScript({
  matches: ['*://console.x.com/*'],
  main: (ctx) => runGuide(ctx, [x])
})
