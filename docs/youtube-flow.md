# YouTube: getting a Client ID and Client Secret

Recorded 2026-12-09 on console.cloud.google.com, English UI, on an account that already had a configured project
(read-only: nothing was created). No keys, project IDs or personal details are stored here.

Each item says how it is known: **seen** = looked at on the real site, **assumed** = written from Google's usual flow,
not seen. The owner tests the assumed parts in a fresh browser profile.

## Journey

Start: `https://console.cloud.google.com/` (signed out goes to `accounts.google.com`; the guide waits for the user).

| # | Page | What happens | How known |
|---|---|---|---|
| 1 | `/projectcreate` | Box `Project name` is pre-filled "My Project NNNNN"; the guide types the suggested name, the user clicks `Create`. A `Parent resource` / location box may need choosing for `Create` to enable | seen |
| 2 | `/apis/library/youtube.googleapis.com?project=ID` | Button `Enable`. Already on: `Manage` and the text `API Enabled`. After `Enable` Google opens `/apis/api/youtube.googleapis.com/...` | seen (already-on state only) |
| 3 | `/auth/overview?project=ID` | Not set up yet: button `Get started` opens a wizard at `/auth/overview/create` | assumed |
| 3a | Wizard: App information | `App name`, `User support email` (a drop-down the user chooses), `Next` | assumed |
| 3b | Wizard: Audience | Radio `External`, `Next` | assumed |
| 3c | Wizard: Contact information | Box `Email addresses`, user types and presses Enter, `Next` | assumed |
| 3d | Wizard: Finish | Tick `I agree to the Google API Services: User Data Policy`, `Create` (both only after the user ticks the terms box in the panel) | assumed |
| 4 | `/auth/branding` | Boxes: `App name`, `Application home page`, `Application privacy policy link`, `Application terms of service link`, `Authorized domain 1…` (button `Add domain`), `Email addresses`; logo (`Browse files`) is skipped on purpose: adding one forces a Google review. `Save` at the bottom | seen |
| 5 | `/auth/audience` | Shows `Publishing status`. In Testing: `Publish app` then a confirm dialog (`Confirm`); afterwards `In production` and `Back to testing` | seen (production state only); Testing state and dialog assumed |
| 6 | `/auth/clients/create` | Drop-down `Application type` → `Web application`; box `Name` is pre-filled; `Authorized JavaScript origins` and `Authorized redirect URIs` each have an `Add URI` button, so two buttons carry the same text; the redirect one adds a box labelled `URIs 1`; `Create` | seen |
| 7 | After `Create` | A pop-up `OAuth client created` with the Client ID and Client secret. **Google shows the secret only here**; later pages show it hidden. Layout of the pop-up not seen | assumed |

## Decisions

- Keys: OAuth **Client ID** and **Client secret** (`GOCSPX-…`), web application type.
- Callback address: `callbackUrl('youtube')` in `lib/config.ts`, entered under `Authorized redirect URIs`. Not under JavaScript origins.
- Authorized domain: derived from the privacy policy address (`siteDomain()`), so Google accepts the home page and privacy links.
- Publishing: the guide recommends `Publish app`. In Testing mode only listed test users can connect and their access ends after 7 days. The cost: Google may show an "unverified app" notice until it reviews the app.
- Scopes (`Data Access`): not set by the guide. The Nany app asks for the YouTube scopes it needs when the user connects. Open question for the owner.

## Things that bite

- First-time wizard (owner's fresh-profile test, 2026-12-09): `Next` is **not** greyed out while the support email or the contact email is empty, so the guide must not use "Next is enabled" as proof. It checks that an email address is on show (chosen drop-down value, or a chip in the contact box). The support email is a custom drop-down (`cfc-select`) the user must choose from.
- Authorized domains take the main domain only (`nanybot.com`), not a subdomain. The redirect address under the OAuth client keeps the full subdomain (`social.nanybot.com/...`).

- The project name is found in the tab title (`Page – Product – PROJECT – Google Cloud console`); the project picker in the page header is not reachable.
- Page text is real DOM here (unlike Facebook's `div[role=button]` soup), but the drop-down is a custom `cfc-select`; its options are matched by text, taking the innermost element.
- Reading the secret: the guide matches `GOCSPX-…` and a `….apps.googleusercontent.com` ID anywhere on the page (including inside boxes), then looks for the ID near the secret. If it cannot read them, the panel shows paste boxes (and asks for the ID too when that is also unreadable).
- If the pop-up is closed before the secret is read, only `Add secret` on the client's page gets a new one.
- Existing clients' pages show real secrets: do not open them while recording.

## Seen on the real site, 2026-12-10: an existing client's page
- Old secrets are masked (`****abcd`) and cannot be viewed again. `Add secret` makes a second one.
- The new secret is **not written on the page**: only the `aria-label` of its copy button ("Copy to clipboard: …") holds it.
- With two secrets `Add secret` is greyed out; the guide then says to disable and delete the old one, or paste a saved secret.
- The pop-up after `Create` has still not been seen; the same label reading covers it if it is built the same way.

