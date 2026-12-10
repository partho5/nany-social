# X: getting a Client ID and Client Secret

Walked 2026-12-10 on the real console (`console.x.com`). No keys, account IDs or personal details are recorded here.

## What the server needs
- **OAuth 2.0 Client ID and Client Secret.** The console says OAuth 1.0a is not available for apps created on or after
  December 1, 2026, so the old "API Key / API Key Secret" cannot sign users in for a new app. The server was changed to match.
- Callback address `<server>/integrations/social/x`; app type "Web app, automated app or bot" (gives a secret).
- Scopes are asked by the server at connect time: `tweet.read tweet.write users.read like.read media.write offline.access`.

## Cost (X's pricing page)
Pay per use, no free tier for new developers: $0.015 per post, $0.20 per post with a link. Credits are bought under Billing.

## Screens (all seen)
| # | Screen | What is there |
|---|---|---|
| 1 | First visit `/accounts/<n>` | "Build with the X API", button `Start Building` |
| 2 | Pop-up "Start a plan" | box `Description`, drop-down `Use case` (has "Making a bot"), `Start plan` (grey until both are set). No terms, no payment |
| 3 | Dashboard / Apps `/accounts/<n>/apps` | `Create app`; app rows are links showing the app name |
| 4 | Pop-up "Create app" | box `App name` (`#app-name`), plan already ticked, `Create` |
| 5 | Pop-up "App created successfully" | Consumer Key, Consumer Key Secret, Bearer Token (not needed), `Close` |
| 6 | App page, not set up `/apps/<id>` | "User authentication settings" with `Set up` |
| 7 | Settings `/apps/settings?appId=<id>` | choices are buttons with `aria-pressed` ("Read and write", "Web app, automated app or bot"); `#callback-url-0`, `Add another`, `#website-url`; `Save changes` stays enabled even when nothing changed |
| 8 | Pop-up "Did you save your OAuth 2.0 Client Secret?" | `Client ID` then its value, `Client Secret` then its value, `Close` (Close goes to the apps list) |
| 9 | App page, set up | "OAuth 2.0 keys": `Client ID` in the open, `Client Secret` masked with `Rotate`; button `Settings` at the top |
| 10 | Pop-up "Rotate OAuth 2.0 Client Secret" | old secret expires "In 24 hours" (default); button `Rotate OAuth 2.0 Client Secret` |
| 11 | Pop-up after rotating | as 8 but only `Client Secret` |

## Not seen
- Signed-out screens; an agreement screen (none appeared for this account); what X says when an app name is already taken.
- A real post with the new sign-in (needs credits and the server change deployed).
