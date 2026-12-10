# Lessons learned: failures and edge cases to avoid on the next platform

Written 2026-12-09 from building Facebook, YouTube and LinkedIn. Each item is something that actually went wrong (or nearly did).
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

## 7. From LinkedIn (2026-12-09): found by the owner's real runs

Each of these made the guide stall, highlight the wrong thing, or loop. All were invisible on stand-in pages until the replica was rebuilt from the real DOM.

**Finding things**
- **Labels carry punctuation.** The real label is "Client ID:" (colon). Compare with the trailing colon stripped. A strict match found nothing and the guide waited forever with no highlight.
- **The same words appear twice.** "Client ID:" is also in the app header. Take the first match that sits in a row with the control you need, not the first match.
- **Controls are often hidden; their label is the target.** LinkedIn's checkbox is see-through (opacity 0) and its file input is 1x1 pixel. Find the box by its label text, highlight and click the visible label.
- **A pop-up repeats the page's button text.** "Request access" exists on every product card and in the pop-up. Search inside the pop-up, found through its heading.
- **Climb to the right container.** "Add redirect URL" lives in an inner container, "Update" and the pencil in the outer one. Stopping at the first container with any button missed "Update". Climb until the container holds what the step needs.
- **Read secrets from the boxes.** A password box holds the real value, so the guide can read it with no "Show" press. Check the real page: do not assume a secret needs a reveal step.

**Detecting state**
- **One typed letter is not a choice.** A company search box was treated as chosen after one letter. On the real page the box is hidden after a pick and a card replaces it. Look at the real DOM before choosing the "done" signal, and prefer a signal the user cannot trigger by half-finishing.
- **Edit mode and view mode differ, and so does the empty state.** The same block has a pencil (view), boxes plus "Add" plus Update/Cancel (edit), and, for a new app, no boxes at all. Handle all three. Never let the fallback be "highlight the heading": it points at text, not at an action.
- **A wrong value saved earlier loops the guide.** The user's app had the callback address under the main domain without the subdomain, so the guide never found its own address and kept asking for the pencil. Detect "the same connection, wrong domain", replace it in its own box, and say so in a note. Never add a second address beside a wrong one.
- **Pre-ticked boxes.** LinkedIn ticks the terms box in the product pop-up already. Tick only when unticked.
- **One step id per repeated item** (`product-0`, `product-1`), or the "once per visit" rule keeps the second one from running by itself.

**Doing things**
- **Programmatic typing may not reach the page's own form model.** Frameworks such as Ember bind on change or blur. `fillField` now also sends `change` and blurs the box.
- **Navigate by itself only from home pages.** The LinkedIn guide sent every non-developer page, even an OAuth consent screen, to the apps list. Only the home page and feed are left automatically.
- **The side panel acts on the active tab, including a tab the agent opened to look at a real page.** Expect the guide to highlight (and possibly click) there.

**Highlight**
- **The tag covers its neighbour.** Rows 32px apart and a 30px tag above-left hid the "Client ID:" label. The tag now sits beside the target when there is room, at the right end of a wide target when there is not, and `tagLift` raises it where a hint sits right above the box.

**The platform's rules (check before promising anything)**
- **A company page is required for every LinkedIn app, even to post to a personal profile**, and a Page super admin must verify the app. Users cannot borrow the owner's page: they cannot verify it.
- **Check what the receiving server asks for.** The server asked for 7 scopes and refused the connection if any was missing; four needed LinkedIn's manual approval. The owner narrowed the personal provider to `openid profile w_member_social`, which needs only two instant products.
- **Tokens without the partner product last about 60 days with no refresh token.** Users reconnect then.
- **Proving a secret needs a real authorization code.** LinkedIn checks the code before the secret, so a dummy-code request gives the same error for a right or a wrong secret. A real approval, exchange and a test post are the only proof. Posting needs a member token (sign-in and consent), never the app keys alone.

**Working on real pages**
- **Inspect with values masked** (print lengths and structure, never secrets). If you open an edit mode to see it, press Cancel, and close your tab.
- **Rebuild the replica from the real DOM dump** (hidden checkbox, wrapper containers, a hidden search box, the extra header label) and keep one replica scenario per state: new app, wrong saved value, finished app.
- **Wait for the panel to render before reading its text in a test** (a Facebook check failed once on timing alone).
- **Never type a password.** A sign-in the user must do: stop and say so.

## 8. From TikTok (2026-12-10): the guide written from docs was wrong; the one written from the real pages worked

- **See the real pages before writing the guide.** Docs gave wrong addresses, a screen that does not exist, and missed the icon, category and eye. Ask the owner to sign in, in a separate development browser, and walk every screen.
- **Run the extension itself on the real site** before calling it done: one wrong nesting level closed the permissions pop-up with nothing chosen, which no stand-in page showed.
- **The extension can fill a file box** (`DataTransfer`, `change` event): carry the logo and the person never hunts for a 1024x1024 picture.
- **Take the page's own "unsaved changes" words as the signal** when it has them, instead of remembering presses.
- **Signing up is part of the flow.** Guide the log-in and sign-up pages on the page, not just "please log in".
- **Two sets of keys on one site** (Production, Sandbox): read only where the address says which.
- **Hidden chat windows are `role=dialog`.** Match the site's own pop-up classes.

## 9. From X (2026-12-10)

- **Check that the server can use the keys before building the guide.** X stopped offering its old sign-in to new apps; a smooth guide
  would have ended in keys that could never connect. The console said so in one line on the app page.
- **Check the price.** X has no free plan for new developers: say the cost before the person starts.
- **A retried button needs its own step id**, or the "once per visit" rule leaves it unpressed.
- **Prefer the page's own state attributes** (`aria-pressed` on X's choice buttons).
- **Browser inspection tools can print secrets** (an element finder listed a button next to the secret with its value). Read pop-ups with
  masked scripts only, and cancel (rotate) any secret that slipped out.

## 10. From Threads (2026-12-10)

- **Look for a second product inside the app a platform already made** before writing a new journey.
- **Detect the app the guide made earlier.** Without that, every run created another app (the owner had four).
- **A count of items without their links means the list is still loading**: do not create by itself then, but never wait forever either.

## Checklist for a new platform

1. Walk the real flow in a signed-in browser (the owner signs in); write `docs/<platform>-flow.md`, marking each item seen / assumed.
2. Find: where the keys appear, whether they are shown once, what expires, what the receiving product needs.
3. Decide how to recognise "ours" (ID in the address), and what the platform does right after "Create".
4. Replace "button enabled" checks with content checks wherever the platform does not grey the button.
5. Limit automatic navigation to home pages; everything else is a link.
6. Give every automatic step a fallback (highlight plus plain words); never a dead end.
7. Add the replica test with the failures above, then ask the owner for a fresh-profile run.
8. Update `AGENTS.md`, `README.md`, `TODO.md`, and this file.
9. Rebuild the replica from the real DOM for each state (empty, wrong saved value, finished), including hidden controls and repeated labels.
10. Prove the keys with a real run when possible (approval, exchange, test post), since some platforms check the code before the secret.
