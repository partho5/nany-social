import { runGuide } from '@/lib/guide/content'
import { youtube } from '@/lib/guide/youtube'

export default defineContentScript({
  matches: ['*://console.cloud.google.com/*'],
  main: (ctx) => runGuide(ctx, [youtube])
})
