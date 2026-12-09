# LinkedIn flow (Postiz)

Walked 2026-12-09 on the owner's real account, read-only: the create form was opened but not submitted; the Products and Settings tabs of an
existing app were read. The Auth tab (shows the Client Secret) and "Request access" (opens a request form) were NOT opened.

## What Postiz needs
- `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` (Auth tab of the app).
- Redirect URI `…/integrations/social/linkedin` (Postiz's "LinkedIn Page" provider uses the same app and `…/linkedin-page`).
- Products: Share on LinkedIn, Sign In with LinkedIn using OpenID Connect, Advertising API.
- Scopes listed on the Auth tab: openid, profile, w_member_social, r_basicprofile, rw_organization_admin, w_organization_social, r_organization_social.
  Missing scope → LinkedIn still logs in, Postiz rejects with `NotEnoughScopes`. Advertising API gives the last four; without its approval, tokens cannot be refreshed.

## Create-app form (`/developers/apps/new`) — seen
Fields: App name (text), LinkedIn Page (combobox: company name or Page URL; must be a Company Page, not a profile; cannot be changed after saving;
"Create a new LinkedIn Page" link), Privacy policy URL, App logo (file upload, "Upload a logo"), Legal agreement checkbox
"I have read and agree to these terms" (API Terms of Use), buttons Cancel / Create app.

## Apps list (`/developers/apps`) — seen
"Create app" button; each app links to `/developers/apps/<number>`; tabs Settings, Auth, Products, Analytics, Team members.
The App ID in the address is a number (not the Client ID).

## Products (`/developers/apps/<id>/products`) — seen
"Added products" (Share on LinkedIn: Default Tier; Sign In with LinkedIn using OpenID Connect: Standard Tier) and "Available products" each with a
"Request access" button (Advertising API: Development Tier, Community Management API, …). Products that need LinkedIn's approval show an
Access Request Form and are reviewed; the answer comes by email.

## Settings — seen
LinkedIn Page with "Verified: <date>" (a Page admin verifies the app), app name, privacy policy URL, logo.

## Assumed (not seen)
- What follows "Create app" (verification step for the Page; the product list in a brand-new app).
- Whether Share on LinkedIn and Sign In are added instantly by "Request access" or ask for a form/terms.
- The Auth tab layout (Client ID, Client Secret behind an eye icon?, "Authorized redirect URLs" box with a pencil).
- The Advertising API request form and how long approval takes.

## What the guide does (built 2026-12-09, personal profile only)
Parts: Create the app → Verify the app → Add the products → Connect to Nany Social → Get your keys. `lib/guide/linkedin.ts`; test `test/linkedin.cjs` (stand-in pages).
- Create form: app name and privacy URL typed by the guide; company page and logo are the user's (a file cannot be chosen from a script without a bundled image; the owner chose "user uploads"); the form's terms box and "Create app" follow the panel's terms box (ticked by default, owner's choice).
- Products: only Share on LinkedIn and Sign In with LinkedIn using OpenID Connect. The user clicks "Request access" (what happens next is unseen). Advertising API is NOT requested: the server's personal LinkedIn provider asks only `openid profile w_member_social`.
- Auth tab: redirect address (`callbackUrl('linkedin')`) first, then the keys. A key is only read from its own row (a first version read the Client ID as the Secret).
- Not built: LinkedIn Page (company posting), which needs the organization scopes and so the Advertising API approval.

## Create form, seen in detail (2026-12-09, after typing "Nany" and picking a company; form never submitted)
- Company box `#associateCompanyTypeaheadInput` (role combobox). Suggestions are `li.artdeco-typeahead__result`. After a pick the box is **hidden** (0x0) and a card with the company name replaces it. So "chosen" = box hidden; "typed a letter" is not a choice.
- Logo: the real `input#appLogoImageUpload` is 1x1; the visible control is `label.image-uploader__upload-label` ("Upload a logo", 126x32), inside two `div`s with the same text.
- Terms: checkbox is 13x13 with opacity 0; its visible control is `label.checkbox-set__label` (257x20).
- App name and privacy boxes have no tied labels: found by placeholder ("Enter your app name", "Begin with http:// or https://").

## Products pop-up, seen (owner's screenshot, 2026-12-09)
"Request access to Share on LinkedIn": "You are requesting access to the Default Tier", Legal agreement with "LinkedIn API Terms Of Use", a terms checkbox that LinkedIn
**already ticks**, buttons Cancel / Request access. The guide ticks the box only if it is not ticked, then clicks the pop-up's own "Request access" (the cards behind it
have buttons with the same text, so the pop-up is searched on its own). Assumed: Sign In with LinkedIn shows the same pop-up.

## Auth tab, seen on the real page (2026-12-09; values masked, nothing changed: the edit pencil was opened and Cancel pressed)
- Rows `div.client-secret__field`: `label` "Client ID:" + text box; `label` "Primary Client Secret:" + **password** box whose value IS the secret (readable with no "Show"), then icon buttons Show / Copy / Remove, then "Generate a new Client Secret". Labels end with a colon.
- Redirect block (`editable-block`): heading "Authorized redirect URLs for your app", addresses as list text, one pencil button (aria-label "Edit OAuth 2.0 scopes", LinkedIn's own wording) placed before the heading.
  Edit mode: each address is a box (aria-label "redirect URL", placeholder "Begin with http:// or https://") with a delete button; button "Add redirect URL"; Cancel / Update.
- Lesson: the first version of the guide looked for "Client ID" with no colon and waited forever with no highlight. Match labels loosely (strip the colon) and read values from boxes.
- Assumed: a brand-new app with no address shows edit mode with no boxes; the guide clicks "Add redirect URL".

## Proven end to end (2026-12-09, the owner's own test app, which the owner said they would delete)
Authorization with `openid profile w_member_social` → code exchanged with the Client ID and Primary Client Secret → token (scope as asked, about 60 days, **no refresh token**) → `/v2/userinfo` worked → `POST /rest/posts` (version 202601, author `urn:li:person:<sub>`) answered 201.
A dummy-code request cannot prove a secret: LinkedIn answers "authorization code not found" for a right or a wrong secret alike.
