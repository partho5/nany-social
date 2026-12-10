# Pinterest: to be implemented later

**Status (2026-12-10): on hold.** Pinterest reviews every app, and public posting needs a second approval. Not offered in the extension for now.

## Procedure for a new platform
1. Check the latest official docs and what the server needs.
2. Write the plan in `TODO.md`.
3. Walk the real pages in the owner's Chrome; note what was seen and what is assumed.
4. Write the guide from the real pages, with a fallback for every step.
5. Test on stand-in pages built from them, then run on the real site until the keys are saved.
6. Update the docs and `docs/lessons-learned.md`.

## Goal and plan
From zero to **App ID** and **App secret key** saved in the extension by themselves:
business account → app request form → wait for Pinterest's approval → redirect address → keys.

## Technical direction
- The guide works out each step from what is on the page (no step counter); content script on developers.pinterest.com only.
- The guide types the form and the redirect address. Account, terms, "Continue" and sending the request are the user's clicks.
- Keys are read on the app's page; if the secret cannot be read, "show", then a paste box. Never reset an existing secret.
- Redirect address `callbackUrl('pinterest')`; privacy link `config.privacyUrl`.

## Pitfalls to avoid
- No screen written from docs alone: selectors come from the real page, with keys masked while looking.
- Never create a second app on a retry; recognise our app by its ID.
- The approval wait is its own screen in plain words, not a spinner or a dead end.
- The app name must not contain "Pinterest" (and needs at least 3 Latin letters or numbers).
- Sign-in may be on country addresses (`xx.pinterest.com`).
- Automatic only when exactly one element matches.

## Pinterest's limits
- Keys only for a **business** account with a verified email and accepted Developer Terms.
- A new app gets **Trial access** after review: Pins and boards are visible only to their creator, and creating a Pin on the live API is refused.
- Public posting needs **Standard access**: "Upgrade" on the app card, plus a video of connecting an account. Forum users report weeks of waiting.
- Docs: <https://developers.pinterest.com/docs/getting-started/connect-app/>, <https://developers.pinterest.com/docs/key-concepts/access-tiers/>

Check these again before starting; they may have changed.

## What already exists
- Screens seen and assumed: `docs/pinterest-flow.md`. The owner's login was a personal account, so nothing past the account screen was seen.
- `lib/guide/pinterest.ts`: account screens only. `test/pinterest.cjs`: not part of `pnpm test`.
- Server (`Social-Media-Manager`, `pinterest.provider.ts`, branch `feat/ai-video-edit`, not committed or deployed on 2026-12-10): keeps the renewed
  refresh token (without it accounts disconnect after about 60 days) and gives a clear message for the Trial refusal.

## To resume
1. Owner gets a business account (`https://www.pinterest.com/business/create/`) and accepts the Developer Terms under "My apps".
2. Add `entrypoints/pinterest.content.ts`:
   ```ts
   import { runGuide } from '@/lib/guide/content'
   import { pinterest } from '@/lib/guide/pinterest'

   export default defineContentScript({
     matches: ['*://developers.pinterest.com/*'],
     main: (ctx) => runGuide(ctx, [pinterest])
   })
   ```
3. In `lib/platforms.ts` add `{ ...brand('Pinterest', siPinterest), round: true, guide: pinterest }`.
4. In `wxt.config.ts` add the hosts `*://developers.pinterest.com/*` and `*://www.pinterest.com/*`.
5. Add `node test/pinterest.cjs` back to the test script in `package.json`.
6. Walk the remaining screens (request form, pending state, app page, redirect address, keys) and finish the guide.
