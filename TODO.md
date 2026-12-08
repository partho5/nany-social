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
- The extension provides the privacy policy link.
- English only.
- UI: instructions in the side panel; vivid pulsing highlight (hot pink unless the user prefers yellow) with a small "Click here" tag, scrolled into view. No draggable box.
- One step structure for all platforms: what to do, what to highlight, what to type, optional extra note.

- Steps only the user can do (password, login): the guide pauses, says so, and resumes by itself.

Tasks:
- [x] Walk the real flow and record it in `docs/facebook-flow.md`
- [ ] Remove template filler (sample tabs, sample content script, sample config)
- [ ] Step structure and element finders (`lib/guide/`)
- [ ] Facebook steps, selectors hard-coded (`lib/guide/facebook.ts`)
- [ ] Content script: highlight, scroll into view, fill, read keys
- [ ] Side panel: current step, "Fill this for me", keys with Copy
- [ ] Test on replica pages in headless Chromium
- [ ] Check element finding on the live Facebook pages (read-only)
- [ ] Test the whole flow with the user
- [ ] Privacy policy page (needs a hosting choice; not needed to get the keys)
- [ ] Move selectors into one file (after the user confirms the flow works)
