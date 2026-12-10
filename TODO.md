# To-do

## Phase 1: project setup (done)
- [x] Clone the template (evanlong-me/create-sidepanel-extension) to a temp folder and review it
- [x] Copy `templates/wxt` into this folder
- [x] Set the project name and description
- [x] Install dependencies
- [x] Type-check and build for Chrome
- [x] Load the build in headless Chromium and check that it starts
- [x] `git init` and a local baseline commit (no push)

## Phase 2: Facebook guide (confirmed)
Selectors are hard-coded first; they move to a single file only after the flow is confirmed to work.

Decisions:
- End result: App ID and App Secret.
- Panel collects the keys where it can; otherwise it instructs the user.
- Extension can type values; the user chooses whether to use that.
- Privacy policy link: `https://nanybot.com/privacy`
- English only.
- Callback URL to enter in Facebook: `https://social.nanybot.com/integrations/social/facebook`
- UI: instructions in the side panel; vivid pulsing highlight (hot pink) with a small "Click here" tag, scrolled into view. No draggable box.
- One step structure for all platforms: what to do, what to highlight, what to type, optional extra note.

- Steps only the user can do (password, login): the guide pauses, says so, and resumes by itself.

Tasks:
- [x] Walk the real flow and record it in `docs/facebook-flow.md`
- [x] Record the callback URL screen and add the URL on the test app
- [x] Remove template filler (sample tabs, sample content script, sample config)
- [x] Step structure and element finders (`lib/guide/`)
- [x] Facebook steps, selectors hard-coded (`lib/guide/facebook.ts`)
- [x] Content script: highlight, scroll into view, fill, read keys
- [x] Side panel: current step, "Fill this for me", keys with Copy
- [x] Test on replica pages in headless Chromium
- [x] Check element finding on the live Facebook pages (read-only)
- [ ] Test the whole flow with the user
- [ ] Move selectors into one file (after the user confirms the flow works)

## Phase 3: one thing glows at a time (user's guideline, 2026-12-08)
- [x] Highlight panel buttons (Next links, Copy, Fill, Start, Reload) when they are the next action
- [x] Copy steps: panel Copy glows first, then the box on the page
- [x] Keys: App ID Copy, then Show on the page, then Secret Copy
- [x] Test on replica pages

## Phase 4: extension icon
- [x] Make 16/32/48/96/128 icons from the Nany Bot logo
- [x] Rebuild and check the icons

## Phase 5: start from the developer home page
- [x] Look at https://developers.facebook.com/ and find "My Apps"
- [x] Panel shows the address as a glowing link when the user is elsewhere
- [x] On that page, highlight "My Apps"
- [x] Test and rebuild
- [x] Signed out: highlight "Login" as a "your turn" step

## Phase 6: platform picker and default app name
- [x] Config file with `appName = 'Nany Social'` and the app name wording
- [x] First screen: Nany logo and the platforms with icons; Facebook active, others "Coming soon"
- [x] Choosing a platform starts its guide; a back button returns to the list
- [x] Facebook app name pre-filled, fitted to Facebook's 30-character limit
- [x] Test and rebuild

## Phase 7: app name typed straight into Facebook
- [x] Fill the Facebook "App name" box automatically; remove the name box from the panel
- [x] Test, check on the real form (without creating an app), rebuild

## Phase 8: all six permissions
- [x] Confirm all six are on the Facebook permissions screen (read-only)
- [x] Guide adds all six, top to bottom; a missing one never blocks or counts as done
- [x] Test and rebuild

## Phase 9: click for me when there is nothing to decide
Decisions: on by default with a "Click for me" switch; the user keeps login, password, app name + Next,
"Create app", new vs existing app, and copying keys. If a click does nothing, "Click here" appears; no retry.
- [x] Mark which steps are safe to do automatically (`lib/guide/`)
- [x] Side panel does them after a short visible pause, once each; switch to turn it off
- [x] Test on replica pages, including a button that ignores automatic clicks
- [x] Check automatic clicks on the real creation screens (without creating an app)
- [x] Rebuild

## Phase 10: make it obvious who clicks
- [x] Blue "Clicking…" for the guide, pink "Your turn: click here" for the user, on the page and in the panel
- [x] Keep "Clicking…" through slow loading (10s, was 3s); then hand the step over to the user ("The extension tried this step, but the page did not react. Please do it yourself.")
- [x] First "Create App": click it even with existing apps, after 3 seconds, with a Stop button
- [x] Final "Create app" stays with the user; say that clicking it accepts Meta's terms
- [x] Test and rebuild
- [x] Tick box "I accept Meta's terms, create the app for me" (off until ticked); then click the final "Create app" after 3 seconds with Stop

## Phase 11: documentation
- [x] Move the browser tests into `test/` so they survive (`pnpm test`)
- [x] Rewrite `README.md`
- [x] `AGENTS.md` for future AI agents: philosophy first, then what has been done

## Phase 12: publish on GitHub
- [x] Check files and history for credentials and personal details
- [x] Create public repository `nany-social` and push `main`

## Phase 13: keep the keys and finish clearly (confirmed 2026-12-08)
- [x] After App ID Copy, scroll up to "Show"; the user clicks it (no longer automatic)
- [x] If the Secret cannot be read: highlight it on the page, then a highlighted paste box in the panel
- [x] Save both keys per platform, base64 encoded (not encryption), for 7 days
- [x] Final screen: custom SVG tick animation, both values with Copy, "Copy these into {appName}"
- [x] "Keys saved" mark on the first screen; "Set up again"; "Delete from this computer"
- [x] Use `config.appName` wherever the product is named
- [x] Update tests, README and AGENTS.md; commit (no push)

## Phase 14: circular platform icons
- [x] Make the platform icons on the first screen circles; rebuild, check, commit

## Phase 15: YouTube guide (confirmed 2026-12-09)
Decisions:
- End result: Google OAuth **Client ID** and **Client Secret** (labels differ per platform).
- Callback URL to enter in Google: `https://social.nanybot.com/integrations/social/youtube`
- Callback URLs live in `lib/config.ts` (one base + the platform id), since each deployment has its own; the privacy policy URL is shared. Facebook moves to the same config.
- Same philosophy as Facebook: auto where nothing to decide; login, password, terms stay the user's.
- Sign-in screen (Google "Branding") has many fields: one highlighted step per field saying what to type or skip (logo skipped; privacy link filled by the guide; emails are the user's).
- Audience: if the user's own Google account is not yet an allowed test user, the guide adds it (user types the email; guide highlights "Add users").
- Google shows the client secret only once, in the pop-up after "Create": the guide reads it there (pattern match), with a paste-box fallback.

Tasks:
- [x] Walk the real Google Cloud flow (read-only until the owner agrees to creating things) and record it in `docs/youtube-flow.md`
- [x] Config: `callbackUrl(platformId)` and `privacyUrl`; use them in Facebook
- [x] Make shared parts platform-neutral: key labels (App ID/Secret vs Client ID/Secret), generic content script
- [x] `lib/guide/youtube.ts`: project, enable API, sign-in screen (each Branding field), test user, client with callback URL, keys
- [x] `entrypoints/youtube.content.ts` (shared main), hosts in `wxt.config.ts`, `guide` in `lib/platforms.ts`
- [x] Test on replica pages in headless Chromium (`test/`)
- [x] Check element finding on the live Google Cloud pages (read-only; configured account, so the first-time wizard and Testing state could not be seen)
- [x] Fix: guide made a second project because Google keeps showing the old one after "Create"; it now remembers the new project ID and opens it. YouTube terms box ticked by default (owner)
- [ ] Owner tests in a fresh browser profile (new project, first-time sign-in screen wizard, Testing → publish, secret pop-up)
- [ ] Update README and AGENTS.md; rebuild; commit (no push)

## Phase 16: "Copied" feedback (owner's request, 2026-12-09)
- [x] Copy button keeps its label; a green "Copied" floats up from it and fades (`.copied-float`, replays on every copy)
- [ ] Owner tries how it feels; adjust wording, colour, speed

## Phase 17: lessons for the next platforms (owner's request, 2026-12-09)
- [x] `docs/lessons-learned.md`: failures and edge cases from Facebook and YouTube, with a checklist for a new platform
- [x] Link it from `AGENTS.md` (read before adding a platform)

## Phase 18: Instagram guide (started 2026-12-09)
Postiz offers two Instagram connections (docs.postiz.com/providers/instagram):
- "Instagram" (Facebook Business): needs an Instagram account linked to a Facebook Page; uses the same Meta app keys as Facebook (`FACEBOOK_APP_ID/SECRET`); callback `/integrations/social/instagram`.
- "Instagram (Standalone)": professional Instagram account only; its own **Instagram App ID / App Secret** (`INSTAGRAM_APP_ID/SECRET`); callback `/integrations/social/instagram-standalone`.
Recommended default (needs the owner's confirmation): **Standalone**. Same end result as every platform (two values), no Facebook Page needed.

Tasks:
- [x] Research Postiz's Instagram setup
- [x] Walk the real Meta flow read-only (stopped at the overview, before "Create app") and record it in `docs/instagram-flow.md`
- [x] Share the Meta pieces with Facebook (apps list, create-app screens, password dialog, reveal-the-secret) in `lib/guide/meta.ts`
- [x] `lib/guide/instagram.ts`, one content script per site (`meta.content.ts` hosts Facebook and Instagram), `guide` in `lib/platforms.ts`; callback `callbackUrl('instagram-standalone')`
- [x] Replica test `test/instagram.cjs`
- [x] Update README, AGENTS.md, lessons-learned; commit
- [ ] Owner runs it in a fresh profile

## Phase 19: Instagram through the Facebook app (owner's decision 2026-12-09, "Option 1")
Postiz's "Instagram" (Facebook Business) connection uses the same Meta app keys as Facebook. So Instagram needs no guide of its own.
The standalone guide (`lib/guide/instagram.ts`, `docs/instagram-flow.md`, `test/instagram.cjs`) stays in the code base, unused.
- [x] Instagram in the picker is derived: green tick ("Keys saved") as soon as Facebook's keys are saved
- [x] Instagram first, Facebook not done: a card "Connect Facebook first; that connects Instagram too", with a glowing button to Facebook, and the reminder that the Instagram account must be linked to the Facebook Page
- [x] Instagram when Facebook is done: green tick screen with the same two keys and the same reminder
- [x] Facebook guide also adds the Instagram redirect address (`callbackUrl('instagram')`) next to the Facebook one, (the Instagram permissions are NOT on the Pages permissions page: open question, see AGENTS.md)
- [x] Keep the standalone code compiling; take its test out of `pnpm test`; note it in README/AGENTS/lessons
- [x] Replica tests, rebuild, commit

## Phase 20: Facebook's final screen says Instagram is connected too (owner's request, 2026-12-09)
Nothing about Instagram while Facebook is being set up (beyond the second address the guide must add). When Facebook is done, its final screen says Instagram is connected too, provided the Instagram account is linked to the Facebook Page.
- [x] `PlatformView` takes `alsoConnects` (platforms whose `via` is this guide); shows a card on the final screen
- [x] Test in `test/via.cjs`: Facebook's final screen shows it; the guide screens do not
- [x] Rebuild, tests, commit

## Phase 21: LinkedIn guide (started 2026-12-09)
Postiz (docs.postiz.com/providers/linkedin): Client ID + Client Secret from the app's Auth tab; redirect `/integrations/social/linkedin`
(the "LinkedIn Page" provider uses the same app, redirect `/integrations/social/linkedin-page`); products Share on LinkedIn,
Sign In with LinkedIn using OpenID Connect, Advertising API (needs LinkedIn's approval form; without it tokens cannot be refreshed and the organization scopes are missing → `NotEnoughScopes`).
- [x] Research Postiz's LinkedIn setup
- [x] Walk the real LinkedIn pages read-only (create form, Products, Settings; not Auth: it shows the secret) → `docs/linkedin-flow.md`
- [x] Owner decisions (2026-12-09): personal profile first, picker label "LinkedIn Personal"; server asks only `openid profile w_member_social`
      (done in `Social-Media-Manager/.../social/linkedin.provider.ts`, uncommitted; LinkedIn Page keeps its 7 scopes); products = Share on LinkedIn + Sign In with LinkedIn using OpenID Connect (instant; no Advertising API); user uploads the logo; LinkedIn Page (company) provider later
- [x] `lib/guide/linkedin.ts` + `entrypoints/linkedin.content.ts` + host permission `www.linkedin.com`
- [x] Replica test `test/linkedin.cjs`
- [ ] Docs (README, AGENTS, lessons), commit
- [ ] Owner runs it in a fresh profile

## Phase 22: LinkedIn fixes from the owner's real run (2026-12-09)
- [ ] Redirect block with no address saved shows "+ Add redirect URL" and no pencil: click that button (it fell back to highlighting the heading above it)
- [ ] Keys: while they are read, highlight them with "Reading your keys" so the owner sees the guide act (the redirect step before it stays first)
- [ ] Highlighter: put the tag to the right of the target when there is room, so it never covers the label above (all platforms)
- [ ] Replica test: empty redirect state (Add button only) + the wrong-address state; look at a screenshot of the tag position
- [x] LinkedIn guide left every non-developer page by itself (it would have hijacked a consent screen): only /feed and the home page are left automatically now (lessons-learned rule: navigate by itself only from home pages)

## Phase 23: TikTok Personal guide (started 2026-12-10; TikTok Business later)
Plan, direction and pitfalls: `docs/tiktok-flow.md`.
- [x] Read the other guides, lessons, the server's TikTok provider and TikTok's docs
- [x] Write the plan (`docs/tiktok-flow.md`)
- [x] Shared pieces: `skip` on a step, textarea typing, optional terms box, final-screen note, `config.termsUrl`
- [x] `lib/guide/tiktok.ts`, `entrypoints/tiktok.content.ts`, `lib/platforms.ts`, host permissions
- [x] Replica test `test/tiktok.cjs`; `pnpm compile` and `pnpm test`
- [x] Independent review of the guide; its findings fixed
- [x] Docs (README, AGENTS, lessons)
- [x] Commit
- [ ] Walk the real portal (browser extension was not connected) and correct selectors
- [ ] Owner runs it and posts a test video

## Phase 24: TikTok rebuilt from the real portal (owner signed in, 2026-12-10)
Development browser: separate Chromium, profile `~/.cache/nany-tiktok-profile`, debug port 9333. Do not close it.
- [x] Walk every real screen (app and Sandbox created, set up and saved); read the signed-out log-in and sign-up screens
- [ ] Record the real flow in `docs/tiktok-flow.md`
- [x] Rewrite `lib/guide/tiktok.ts` and the replica test from the real DOM
- [x] From zero: sign-up / log-in screens are the user's turn, with highlight
- [x] The extension uploads the app icon itself (bundled Nany Bot logo, `assets/nany-logo-1024.png`)
- [x] Check the new guide against the real pages; run all tests

## Phase 25: every platform as smooth as TikTok (owner's request, 2026-12-10)
Intent: the extension sets logos itself where a platform wants one, and removes every other needless user action or confusion.
- [x] Audit Facebook, YouTube, LinkedIn: list ideas, argue against each, decide (`docs/smoothness-review.md`)
- [x] Implement the decided changes
- [x] Tests, docs
- [x] Commit

## Phase 26: keys are read by themselves on every platform (owner's request, 2026-12-10)
TikTok is proven on the real site. Facebook, YouTube and LinkedIn read their keys in code, with a paste box as fallback, but that is not proven.
- [x] Open Facebook, Google and LinkedIn in the owner's own Chrome (Claude in Chrome); owner's correction
- [x] Run each platform's last step there; fix whatever falls back to pasting
- [x] LinkedIn: both keys readable on the real Auth tab
- [x] Facebook: "Show" sat 10 levels above the secret box (guide looked 8 up); fixed. App ID and secret readable on the real page after the password
- [x] YouTube: owner said yes to "Add secret". The new secret is only in the Copy button's label, which the guide did not read; fixed, plus a way out when two secrets already exist
- [x] All tests pass with both fixes; docs
- [x] Owner ran YouTube on the real site: the panel took the Client ID and secret by itself (2026-12-10)
- [x] Tests that imitate the real key screens; docs

## Phase 27: X (owner's request, 2026-12-10)
Same bar as the others: seamless, keys copied into the extension by themselves, pause only for manual steps.

Researched 2026-12-10 (X's current docs):
- Console `console.x.com`. First visit: Start Building → "Start a plan" (description, use case) → New App. Credentials are shown once; regenerating cancels the old ones.
- Pay per use: credits are bought in the console. A post costs $0.015, a post with a link $0.20.
- Docs say **OAuth 1.0a is disabled for new apps**. The server's `x.provider.ts` signs in with OAuth 1.0a (`X_API_KEY`, `X_API_SECRET`). One docs page disagrees, so confirm on the real console.

Decisions after arguing against the first plan:
- Walk the real console before writing the guide (TikTok: the guide written from docs was wrong).
- Do not build a guide that ends in keys the server cannot use: if a new app has no OAuth 1.0a, move the server's X sign-in to OAuth 2.0
  (keeping 1.0a for keys that already work), and the guide collects Client ID and Client Secret instead.
- Agreement and payment stay the user's own clicks. Secrets are read the moment they appear; fallback is paste, then regenerate.

Walked 2026-12-10 on the real console: OAuth 1.0a is NOT available for apps created from December 1, 2026. The server must use
OAuth 2.0 (Client ID + Client Secret); existing 1.0a keys keep working. See `docs/x-flow.md`.

Tasks:
- [x] Research docs and the server's X code
- [x] Developer account (Start plan); walk create app, sign-in settings, secret pop-up, rotate, returning app
- [x] `docs/x-flow.md`
- [x] Server (`Social-Media-Manager`, branch `feat/ai-video-edit`, no commit or deploy): X OAuth 2.0 with refresh, 1.0a kept;
      "either pair of keys" on the credentials page; callback page reads `code`/`state`
- [x] Server: type-check; check the connect link and key rules with a small script
- [x] Extension: `lib/guide/x.ts` (dev account, app, sign-in settings, secret pop-up, returning app with Rotate), drop-down filling,
      content script, platform, permission, cost note
- [x] Replica test from the real structure; all tests
- [ ] Run on the real console to saved keys (owner reloads the extension and opens the panel)
- [x] Docs, lessons
- [x] X, owner's question: say in the panel why "Rotate" is needed and to leave "In 24 hours"
- [ ] X, owner's real run: "Settings" and "Rotate" said "Your turn"; let them run by themselves on every visit, with a test
- [ ] X: remove "Rotate" (X refused it with a 409 on the owner's run). A set-up app offers "Make a new app for me" or a paste box; tests, docs
- [x] X: no Rotate highlight (owner); a set-up app offers a paste box or a new app

## Phase 28: Pinterest (owner's request, 2026-12-10), ON HOLD: see `PINTEREST.md`
Goal: from zero to App ID and App secret key saved in the extension by themselves.

Known now (official docs and the real portal, `docs/pinterest-flow.md`):
- Needs a **business** account, verified email, Developer Terms. The owner's login is personal: the first screen stops there.
- Keys appear only after Pinterest approves the app request (Trial access). The flow has a wait in the middle.
- Trial keys cannot publish public Pins. That needs Standard access (video of the sign-in, then review).

Technical direction:
- `lib/guide/pinterest.ts`, content script on developers.pinterest.com only; step worked out from the page, no counter.
- Account, terms, "Continue" on the business page, sending the request: the user's clicks. Typing the form and the redirect address: the guide's.
- Keys: read on the app's page; secret fallback is "show", then the paste box. Never reset an existing secret.
- Redirect address `callbackUrl('pinterest')`; privacy link `config.privacyUrl`.

Not to do / pitfalls (from `docs/lessons-learned.md`):
- No guide screen written from docs alone: every selector comes from the real page, masked when it shows keys.
- App name must not contain "Pinterest". Recognise our app by its ID, never create a second one after a retry.
- "Waiting for approval" is its own screen with plain words, not a spinner or a dead end.
- Country subdomains (xx.pinterest.com) exist for sign-in. Say the posting limit before the person starts.
- Automatic only when exactly one element matches; one step id per retry.

Tasks:
- [x] Research docs, walk the first real screens, read the server's Pinterest code
- [x] `docs/pinterest-flow.md` (seen / from docs)
- [x] Guide for the screens seen (account), platform, content script, permission, start and finish notes, test
- [x] Server: keep the new refresh token Pinterest returns; plain message for the Trial posting refusal
- Later: Owner: business account (manual)
- Later: Walk: app request form, pending state, app page, redirect address, keys; finish the guide and test
- Later: Run on the real site to saved keys; lessons, AGENTS, README
- [x] Save the plan in `PINTEREST.md`; take Pinterest out of the picker, permissions and test run

## Phase 29: Threads (owner's request, 2026-12-10)
Check first: how much extra work, given Facebook is done. Answer: small.
- Same Meta app: add the use case "Access the Threads API". No app review for accounts invited as Threads testers.
- Server (`threads.provider.ts`) needs no change: `THREADS_APP_ID` / `THREADS_APP_SECRET`, callback `callbackUrl('threads')`,
  permissions `threads_basic`, `threads_content_publish`, `threads_manage_replies`, `threads_manage_insights`.

Plan: the user's existing app (or a new one) → add the use case → 3 permissions → redirect address → invite own account as tester
(accepted by the user on Threads, before the keys) → Threads app ID and secret ("Show", password) read into the extension.
Avoid: a second content script on developers.facebook.com; changing an app the user did not choose; keys step before the tester step;
reading the Facebook app ID/secret instead of the Threads ones.

Owner confirmed (2026-12-10):
- One Facebook run does Facebook, Instagram and Threads on one app; Threads keys are collected in the same run.
- Existing app: reuse it, add only what is missing (saved app ID, then our app name; several: the user picks, or makes a new one).
- No Threads account: skip (a tick box "Also set up Threads", on by default). Test with a new app.
- Threads tile: connected with its own keys; "Add Threads" when Facebook is done without it.

Tasks:
- [x] Docs, server code, real screens (read-only): permissions, settings, use-case list, roles pop-up
- [x] New test app on the real site: both use cases at creation or after; does saving need the Uninstall/Delete addresses
- [x] Panel: option tick box, keys saved for a second platform, side page (Threads invite)
- [x] `lib/guide/threads.ts`; Facebook guide includes it; reuse an existing app instead of creating
- [x] Threads tile
- [x] Replica tests; all tests
- [x] `docs/threads-flow.md`, AGENTS, README, lessons
- [ ] Owner runs it to saved keys
