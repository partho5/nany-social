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
- [x] Keep "Clicking…" through slow loading (10s, was 3s); then say it did not go through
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
