# Lessons learned: failures and edge cases to avoid on the next platform

Written 2026-12-09 from building Facebook and YouTube. Each item is something that actually went wrong (or nearly did).
Read it before adding a platform; add to it whenever a new failure shows up. The Facebook-only selector traps are in
`AGENTS.md` ("Things that bite"); this file is about patterns that repeat on every platform.

## 1. Reading the page

- **Do not take "the Next/Create button is enabled" as proof that a field is filled.** Google's sign-in wizard leaves `Next` enabled
  with an empty support email or contact email, so the guide pressed it and skipped the user's input. Check the content
  instead (an email address on show, a chip, a value). Only use "enabled" when the platform really greys the button out.
- **Titles and labels get shortened.** Google's tab title shows "Nany Social auto pu…". Never match on a full display name
  alone: match on an ID from the address first, and accept a shortened name as a second way.
- **Identical text, several elements.** Two `Add URI` buttons (origins and redirect URIs); a wrapper `div` holding exactly the
  same text as the option inside it. Choose by position (the first one after a heading) or take the innermost element, and
  keep the rule "automatic only when exactly one element matches" (`unambiguous`).
- **Custom drop-downs are not `<select>`.** Google's `cfc-select` needs a click to open and a second click on the option; the
  chosen value shows as text inside it. Treat them as two steps and detect the result from the text.
- **Pages load in stages.** The title, the fields and the buttons arrive at different times. Until the page is recognisably
  loaded, return "waiting"; never decide "wrong page" from a half-loaded one (that sent the guide to create a project again).
- **Page content can hide in frames or load late.** `innerText` of the new-project page was empty for several seconds.
  Retry on the next poll instead of concluding something is missing.
- **A first-time state differs from a configured one.** The sign-in wizard exists only on a new project; an account that is already
  set up never shows it. Record in the flow doc which states were **seen** and which were **assumed**, and test the first-time
  state in a fresh browser profile.

- **One site, several platforms: one content script.** Facebook and Instagram both live on developers.facebook.com. Two scripts would both answer the
  panel and draw two highlights, so one script hosts all guides for a site and every panel message names its platform.
- **A step list that ends the flow must come last.** The final screen appears the moment the keys are read, so anything the user still has to do
  (Instagram: add the tester) must come before the keys. Carry "this step is done" in the address (`?nany=customize`) when the page itself shows nothing.

- **Check what a platform's connection really needs before promising "automatic".** Instagram through Facebook looked free (same keys), but it needs its own redirect
  address and Instagram permissions that live in a different use case. Verify read-only first, then say what is and is not covered.

## 2. State and identity

- **After "Create", the platform may keep showing the old thing.** Google keeps the previous project selected, so the guide
  thought "no project yet" and made another (and another). After creating something, remember its ID and open it. The
  Project ID is shown on the create page. Clear the memory when the flow finishes.
- **Recognise "ours" by ID, not by name.** Users rename things; names are truncated; old runs leave look-alikes.
- **Memory that outlives the flow causes loops.** Give it an expiry (one day here) and a "recent" window, and clear it at the end.
- **"Set up again" must not re-read the old keys.** The old page still shows them, so the guide saves them again. Leave the
  page (or open a new tab) before deleting or restarting.

## 3. Doing things for the user

- **Only navigate by itself from the platform's home pages.** The guide hijacked the user's own pages (Manage resources) by
  sending them to "create a project". Elsewhere, show the link and let the user decide.
- **`after` means "only if the extension did the earlier step".** Use it so a user's own choice is never carried forward, but do
  not put it on a plain `Next` that carries no decision, or the guide stops after the user did the previous step themselves.
- **A user's input is the user's.** Support email, contact email, password, login: highlight and instruct. Do not guess or reuse
  an address the guide has seen elsewhere.
- **Agreements: one box per platform, decided by the owner.** Facebook's box starts unticked; YouTube's starts ticked
  (`terms.acceptedByDefault`, owner's decision). Always visible, with links, and untickable.
- **Never open a page that shows real secrets while recording a flow** (existing OAuth clients). Look at forms, not at the user's data.
- **Anything that deletes the user's data asks first.**
- **A change in permissions needs an extension reload.** New host permissions only apply after reloading the extension at
  `chrome://extensions` and refreshing the platform tab. "Nothing happens" right after a build usually means this.

## 4. Keys and secrets

- **Find out when the platform shows the secret, and for how long.** Google shows the Client Secret once, in the pop-up after
  "Create". Read it right then, by pattern (`GOCSPX-…`, `….apps.googleusercontent.com`) and not by layout, so a changed pop-up still
  works. Facebook hides it behind "Show".
- **Always have a fallback.** Paste boxes in the panel (asking for the ID too when it cannot be read); and a way to get a new
  secret when the pop-up was missed (`Add secret`).
- **Testing-mode apps lose access.** Google ends a test-mode user's refresh token after 7 days; publishing the app avoids it
  (the cost: an "unverified app" notice). Check each platform for this kind of expiry before choosing a default.
- **Authorized domains take the main domain only** (`nanybot.com`); the redirect address keeps the full subdomain
  (`social.nanybot.com/...`). Per-platform callback addresses come from `callbackUrl(platformId)` in `lib/config.ts`.
- **Do not set scopes for the user unless the target needs them declared.** Postiz asks Google for the scopes itself when
  connecting; pre-declaring them is a long table that is hard to automate. Decide per platform whether the receiving
  product asks by itself.

## 5. Wording

- **Say literally what happened and who acts next.** Not "did not go through". Use: "The extension tried this step, but the page did not
  react. Please do it yourself."
- **Long messages go in the side panel only; the page tag stays short** ("Your turn: click here").
- Name what the user can see, not technical terms. Blue "Clicking…" is the extension; pink "Your turn" is the user.

## 6. Testing

- **Stand-in pages prove the logic, not the site.** Make the replicas imitate what broke: truncated titles, buttons that stay enabled,
  the old project shown after Create, two buttons with the same text, a wrapper around an option.
- **Test the negatives:** the guide must NOT click Next while the email is empty; must NOT create a second project; must NOT
  press things when the terms box is unticked.
- **Test pitfalls:** quoting inside HTML strings in replica pages breaks silently (a script error leaves a function undefined);
  the first load of a tab opened by the extension bypasses Playwright's routing; delete keys only after leaving the page that shows them.
- **A fresh browser profile finds what a configured account hides.** Ask the owner to run each new platform in one.

## Checklist for a new platform

1. Walk the real flow read-only; write `docs/<platform>-flow.md`, marking each item seen / assumed.
2. Find: where the keys appear, whether they are shown once, what expires, what the receiving product needs.
3. Decide how to recognise "ours" (ID in the address), and what the platform does right after "Create".
4. Replace "button enabled" checks with content checks wherever the platform does not grey the button.
5. Limit automatic navigation to home pages; everything else is a link.
6. Give every automatic step a fallback (highlight plus plain words); never a dead end.
7. Add the replica test with the failures above, then ask the owner for a fresh-profile run.
8. Update `AGENTS.md`, `README.md`, `TODO.md`, and this file.
