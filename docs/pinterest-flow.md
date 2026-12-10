# Pinterest flow

Researched 2026-12-10: Pinterest's developer docs (connect app, access tiers, sandbox, authentication) and the real portal.

| Screen | State | What it shows / what the guide does |
|---|---|---|
| `developers.pinterest.com/apps/` with a personal account | **seen** | Redirects to `/account-setup/` |
| `/account-setup/` | **seen** (personal) | "Create your new developer account"; cards "Oops, this is your personal account" (link "Log in"), "Verify your account", "Agree to the Developer Terms" |
| `www.pinterest.com/business/create/` while signed in | **seen** | "Get a free business account", the current email, "Continue" (accepts Business Terms), "Or log out and create a new account" |
| `/apps/`, button "Connect app", request form | from docs | Name (3+ Latin letters or numbers, never "Pinterest"), details, privacy policy, then review by Pinterest |
| Waiting for approval | not seen | Result comes by email |
| App page: "Manage" → "Configure" → "Redirect URIs" → "Add" | from docs | |
| App ID and App secret key | from docs | Shown on "My apps" once approved |

## Limits to tell the user
- Trial access: Pins and boards are visible only to their creator. Developers report `403` code 29 when a Trial app creates a Pin on the live API.
- Public posting needs Standard access: "Upgrade" on the app card, plus a video of the sign-in flow. Forum reports of weeks of waiting.

## Server (`pinterest.provider.ts`)
Keys `PINTEREST_CLIENT_ID` / `PINTEREST_CLIENT_SECRET`, redirect `callbackUrl('pinterest')`. Refresh tokens are "continuous" (60 days, renewed on each refresh), so the new one must be stored.
