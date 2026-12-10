# Handoff notes for AI agents

Read this before changing anything. Written 2026-12-08.

## 1. Philosophy

**Creating social media API credentials is very hard for non-technical people. Remove the effort.**
They should never have to search a page for the right button.

The rules that follow from this, all set or approved by the owner:

1. **Do it for them when there is nothing to decide.** Otherwise tell them exactly what to do.
2. **Say clearly who acts.** Blue "Clicking…" is the extension. Pink "Your turn: click here" is the user.
   Never leave them waiting and unsure which it is.
3. **One thing glows at a time**, on the platform page or in the side panel.
4. **Never a dead end.** If an automatic action fails, or a button cannot be found, fall back to
   highlighting and written instructions. No repeated retries.
5. **No promise of full automation.** Where the user must act (login, password), just say so plainly.
   The owner does not want discussion of these limits; discuss how much effort can be removed.
6. **Agreements stay the user's.** The final "Create app" accepts Meta's terms, so it is automatic only
   after the user ticks that they accept them. YouTube is the owner's exception: its box is ticked by default
   (`terms.acceptedByDefault`), still visible with links, and the user can untick it.
7. **Plain words.** Instructions name what the user can see, never technical terms.
8. **Same experience on every platform**: each step says what to do, what to highlight, what to type,
   and an optional extra note.

**Before adding a platform, walk its real pages (ask the owner to sign in) and read `docs/lessons-learned.md`**: the failures and edge cases from Facebook, YouTube and LinkedIn
(button-enabled traps, truncated titles, the old project shown after Create, secrets shown once, and more).

### Working with the owner

- The owner decides and discusses; the agent does all the hands-on work (setup, build, test).
- Write the plan in `TODO.md` before writing code, then tick tasks off.
- Do not ask for permission to continue when the next step serves the stated goal. Bring only real
  decisions, worded as what the user will experience, each with a recommended default.
- Keep answers short.

## 2. What has been done

| Step | Result |
|---|---|
| Setup | WXT + React + TypeScript side panel, from the `create-sidepanel-extension` template; sample code removed |
| Research | Facebook flow walked on a real developer account, recorded in `docs/facebook-flow.md` |
| Guide | Side panel steps and a pulsing highlight that scrolls into view |
| One glow | Panel buttons (Copy, Next links) glow when they are the next action |
| Branding | Nany Bot logo as icon; platform picker as the first screen |
| Start point | Starts at `https://developers.facebook.com/`; handles signed-out visitors |
| App name | Typed into Facebook automatically from `lib/config.ts`, trimmed to Facebook's 30 characters |
| Permissions | Adds `business_management`, `pages_manage_engagement`, `pages_manage_posts`, `pages_read_engagement`, `pages_show_list`, `read_insights` |
| Connection | Enters the OAuth callback URL and the privacy policy URL, and saves them |
| Keys | App ID Copy, then the user clicks "Show". If the Secret cannot be read, the page highlights it and the panel offers a paste box |
| Saving | Both values saved per platform for 7 days, base64 encoded (not encryption; the owner chose this) |
| Finish | Animated SVG tick, both values with Copy, "Keys saved" on the first screen, "Set up again", "Delete from this computer" |
| Click for me | Does steps with no decision, on by default; terms tick box for "Create app"; Stop button on both "Create app" clicks |

YouTube (added 2026-12-09, see `docs/youtube-flow.md`): `lib/guide/youtube.ts`. Journey: new project → YouTube Data API on →
sign-in screen (first-time wizard, then Branding fields) → publish the app → OAuth client (Web application, callback URL) → the secret
pop-up. Facebook and YouTube share `lib/guide/content.ts` (page side) and `lib/guide/helpers.ts` (step builders). Callback
addresses are `callbackUrl(platformId)` in `lib/config.ts`; the privacy policy address is shared.

Instagram (2026-12-09, see `docs/instagram-flow.md`): **no guide of its own.** The owner chose Postiz's "Instagram" connection, which uses the Facebook
app's keys. `lib/platforms.ts` gives Instagram `via: facebook`; `components/via-view.tsx` shows a green tick screen with Facebook's keys when they are saved,
or "Connect Facebook first" with a glowing button when not. The Facebook guide also adds `callbackUrl('instagram')` to the redirect addresses. The standalone
guide (`lib/guide/instagram.ts`, shares Meta's screens through `lib/guide/meta.ts`) stays in the code base, unused, with `test/instagram.cjs` (not run by `pnpm test`).

Threads (2026-12-10, see `docs/threads-flow.md`): `lib/guide/threads.ts`. Same Meta app, own keys. The Facebook guide runs it between the addresses and its keys
("Also set up Threads" tick box, `PlatformGuide.option`); the Threads tile runs it alone on the saved Facebook app. `Step.keysFor` saves a second platform's keys while the guide goes on.
The Meta guides now open an app with our name instead of creating another (`existingApp` in `meta.ts`).

LinkedIn Personal (2026-12-09, see `docs/linkedin-flow.md`): `lib/guide/linkedin.ts`, one content script on all of www.linkedin.com. Journey: create app (name, company page and logo are the
user's; privacy URL typed) → verify with the company page → add Share on LinkedIn and Sign In with LinkedIn (no Advertising API) → redirect address → keys on the Auth tab.
The server's personal LinkedIn provider asks only `openid profile w_member_social` (changed 2026-12-09, owner's decision; LinkedIn Page keeps its 7 scopes), so no LinkedIn approval is waited for. LinkedIn Page is not built yet.
The create form, products pop-up and Auth tab were seen on the real site; the verify step and a brand-new app's pages are **assumed**. The owner's Client ID and Secret were proven end to end (approval, token, a test post): see the flow doc.

TikTok Personal (2026-12-10, see `docs/tiktok-flow.md`): `lib/guide/tiktok.ts`, built from the real portal and run there from "Create app" to saved keys. Sign-up / log-in pages are the user's turn, highlighted.
Uses the app's **Sandbox** (TikTok rejects personal-use apps at review), so posts are expected to be private and videos only. No terms box (`terms` is optional): the guide accepts nothing. TikTok Business is not built.

X (2026-12-10, see `docs/x-flow.md`): `lib/guide/x.ts`, built from the real console. Developer account → app → sign-in settings → the one-time
secret pop-up; for a set-up app the guide never rotates: paste a saved secret or create a new app. Keys are the **OAuth 2.0 Client ID and Secret**: X gives new apps no OAuth 1.0a, so the
server (`Social-Media-Manager`, `x.provider.ts`) was changed to match, keeping old keys working. Only the app the guide made is changed by itself.
The panel states X's price per post before starting (`PlatformGuide.startNote`).

Pinterest: **on hold** (owner, 2026-12-10, it needs Pinterest's app review). Not offered; see `PINTEREST.md` before resuming.

**Logos** (owner's decision 2026-12-10): where a platform asks for one, the extension uploads the bundled Nany Bot logo (`lib/guide/logo.ts`, `Step.upload`); done for TikTok and LinkedIn, deliberately not YouTube (a logo forces Google's review).
Other smoothness decisions are in `docs/smoothness-review.md`: Facebook "Show" is clicked for the user, and Facebook "Next" (app name) and YouTube "Create" (project) go by themselves after a 5 s Stop.

Facebook journey: developer home → My Apps → Create App → name → use case → business →
requirements → overview → password → dashboard → permissions → callback URL → privacy URL → keys.

The user does: login and password, and copy the keys at the end. They also click "Create app" unless they ticked the terms box.

## 3. How the code works

| File | Role |
|---|---|
| `lib/guide/types.ts` | The step structure shared by all platforms |
| `lib/guide/facebook.ts` | `resolve()` maps the current page to one step. All Facebook selectors and URLs |
| `lib/guide/dom.ts` | Find elements by visible text and labels; fill; press |
| `lib/guide/highlight.ts` | The on-page highlight, in a closed shadow root |
| `lib/guide/auto.ts` | Decides whether the extension or the user acts |
| `lib/guide/content.ts` | Page side for every platform: answers the panel, draws the highlight, performs actions. `entrypoints/<site>.content.ts` lists the guides on that site (one script per site; messages name the platform) |
| `lib/guide/meta.ts` | Meta's create-app screens, password dialog and reveal-the-secret step, shared by Facebook and Instagram |
| `components/guide-view.tsx` | Side panel guide: polling, auto actions, paste box |
| `components/platform-view.tsx`, `components/finished.tsx` | Guide until keys are saved, then the final screen |
| `lib/saved-keys.ts` | Saving, expiry and deletion of keys. New platforms get it by having a `guide.id` |
| `components/platform-picker.tsx`, `lib/platforms.ts` | First screen |
| `lib/config.ts` | Product name and suggested app name |

- **No step counter.** The step is worked out from what is on the page, so reload, Back and manual
  clicks stay in sync.
- The panel asks the content script for the current step every 500 ms. If it stops asking (panel
  closed), the highlight is removed.
- Automatic actions are timed by the **panel**, because its memory survives page loads. Navigation steps
  run once per session so the browser's Back button is not undone. `repeatable` steps run again on a
  new visit. `after` allows a step only if the extension did the earlier one, so a user's own choice
  is never carried forward for them.
- Pause before acting: 1.2 s, or 3 s with Stop. An action that has no effect after 10 s becomes the user's turn.
- A step is automatic only when its button text matches exactly one element.

### Adding a platform

1. Walk the real flow and record it in `docs/<platform>-flow.md`.
2. Write `lib/guide/<platform>.ts` exporting a `PlatformGuide`.
3. Add `entrypoints/<platform>.content.ts`. `facebook.content.ts` is almost generic; move the shared
   part into one function rather than copying it.
4. Add `guide` to the platform in `lib/platforms.ts`, and its hosts to `wxt.config.ts`.

## 4. Verified and not verified

Verified on the real Facebook site:
- Page structure and labels behind the selectors.
- Typing into the app name and callback URL fields.
- Automatic clicks on the creation screens up to the overview.
- The owner has run the extension there and reported on it.

Key reading on existing apps (2026-12-10): TikTok and YouTube (a client's own page, "Add secret") finished by themselves with the extension;
Facebook ("Show", then password) and LinkedIn values were confirmed readable on the real pages.

**Not confirmed on the real site** (check these first):
- Automatic "Create App" and "Create app" clicks.
- Automatic permission "Add" and "Save changes".
- The Facebook paste-box fallback.
- The scroll back up to "Show" after copying the App ID.
- The pause at the password dialog.

The tests in `test/` use stand-in pages written to imitate Facebook. Passing them does not prove the
real site works.

## 5. Open work

- [ ] Owner confirms the Facebook flow end to end.
- [ ] Then move selectors into one file, so a Facebook layout change needs only that file edited.
      They are hard-coded on purpose until then.
- [ ] Owner tests YouTube in a fresh browser profile. **Not confirmed on the real site**: the first-time sign-in screen wizard
      (`overviewStep`), the Testing-state `Publish app` dialog, the layout of the secret pop-up (the guide matches `GOCSPX-…` and the
      Client ID anywhere on the page), and clicks on Google's custom drop-down. The Branding page, client form and project page were seen.
- [ ] Scopes (`Data Access`) are not set by the YouTube guide; decide whether it should.
- [ ] Instagram through Facebook: the Instagram permissions (`instagram_basic`, `instagram_content_publish`, …) are not on the Pages permissions page. Decide whether the
      Facebook guide should add the Instagram use case to the app (not verified on the real site).
- [ ] LinkedIn Personal: owner runs it in a fresh profile (the unseen pages are listed in `docs/linkedin-flow.md`). Then LinkedIn Page, if wanted.
- [ ] TikTok: owner adds their account and posts a test video (check whether an inbox upload can be published publicly).
- [ ] Check on a real account whether an unpublished Facebook app's posts are visible to the public; send keys straight into Nany Social (`docs/smoothness-review.md`).
- [ ] X: owner runs the guide in their Chrome; deploy the server change; add credits and post a test (not yet proven end to end).
- [ ] Threads: owner runs it with a new app. Not seen on the real site: sending and accepting the tester invitation, the secret after "Show".
- [ ] Next platforms.
- Firefox, Edge and Safari scripts come from the template and are untested.

## 6. Things that bite

- Facebook buttons are mostly `div[role=button]`; class names are useless as selectors.
- "I don’t want to connect a business portfolio yet" uses a curly apostrophe.
- "Save changes" looks the same saved or unsaved, so the content script tracks edits.
- A use case card exposes no ticked state; `Next` becoming enabled is the signal.
- Code-made clicks are not "trusted" events. `chrome.debugger` could fake real ones but shows a warning
  banner, so it was rejected.
- In tests, the first load of a tab opened by the extension bypasses Playwright's routing.
- Google Cloud: the project name is read from the tab title; clients' pages show real secrets, so never open them while recording a flow.
- Use `corepack pnpm`.
- Anything that deletes the user's data asks first (`Delete from this computer` shows "Yes, delete" / "Keep them").
- Never type a password, and never write secrets, account IDs or personal details into the repository.
