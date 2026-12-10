import { runGuide } from '@/lib/guide/content'
import { tiktok } from '@/lib/guide/tiktok'

export default defineContentScript({
  matches: ['*://developers.tiktok.com/*'],
  main: (ctx) => runGuide(ctx, [tiktok])
})
