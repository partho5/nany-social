# TikTok Personal: the real flow

Walked on the real developer portal on 2026-12-10 (owner signed in), and the finished extension was run there from the
"Create app" pop-up to the saved keys. TikTok Business (`tiktok-business`) is out of scope.
The first version was written from TikTok's docs alone and was wrong from the first screen: never build a guide that way.

## What the server needs
- `TIKTOK_CLIENT_ID` (TikTok: **Client key**) and `TIKTOK_CLIENT_SECRET` (**Client secret**).
- Redirect address `callbackUrl('tiktok')`.
- All six scopes or it refuses the connection: `user.info.basic`, `user.info.profile`, `user.info.stats`, `video.list`, `video.publish`, `video.upload`.

## Why a Sandbox
TikTok rejects personal-use apps at review. A Sandbox works without review, but (from TikTok's docs, **not tested**):
direct posts are private only and the TikTok account must be private; photo posts need a verified domain, so videos only;
whether an inbox upload can then be published publicly is not stated.

## Screens (seen unless marked)
| # | Where | What is there | Who |
|---|---|---|---|
| 0 | `/portal/login`, `/portal/signup` | Email, password, "Log in", "Sign up"; sign-up: email, "Send code" (terms accepted by continuing). Steps after the code: **unseen** | User, highlighted |
| 1 | `/portal/apps` | "You do not have any apps yet", "Connect an app"; later a table `[data-testid=apps-table]` | Extension |
| 2 | Pop-up "Create app" (`.semi-tt4d-modal-content`) | "Ownership": Individual / Organization, "Confirm" (`aria-label=confirm`); then `#appName`, App type "Other", "Create app" | Extension (Stop on create) |
| 3 | `/app/<id>/pending` | `button[role=radio]` "Production" / "Sandbox" (`aria-checked`) | Extension |
| 4 | `/app/<id>/sandbox` | "Create Sandbox"; pop-up "Create a Sandbox" (name, clone tick left off, "Confirm") | Extension |
| 5 | `/app/<id>/sandbox/<sid>` | One long page. App name (prefilled, 50), Category (custom list), Description (120), Terms URL, Privacy URL, Platforms; "Web/Desktop URL" appears after ticking Web | Extension |
| 6 | App icon | `input[data-testid=app-icon-upload]`, exactly 1024x1024; a preview `img` appears | Extension uploads `assets/nany-logo-1024.png` |
| 7 | "Add products" (`.TUXModal`) | Cards `[data-testid=add-product-modal-card-item]`; "Content Posting API" needs Login Kit first; "Add" becomes "Added"; "Done" | Extension |
| 8 | `#login`, `#content_posting_api` | Redirect inputs `[id^=loginKitConfig.redirectUris]` (only with Web ticked); switch `[data-testid=direct-post-switch]` | Extension |
| 9 | "Add scopes" pop-up | Lists only scopes not yet on the app; row = `img[alt=<scope>]` and "Add" (greys out); closed with the cross | Extension |
| 10 | Save | "This form has unsaved changes" shows until "Apply changes" succeeds; the button never greys | Extension (Stop) |
| 11 | Target Users | `[data-testid=add-target-user]` → pop-up "Connect TikTok account" → "Continue" → TikTok sign-in. The list after adding: **unseen** | User |
| 12 | Credentials | "Client key" / "Client secret" as dots with an eye (a plain `div`). Key starts `sb` (18), secret 32 | Extension reveals and reads |

## Things that bite
- A hidden chat window is `role=dialog`, and the footer names every product. Only the two pop-up classes count.
- The left menu repeats every section title; sections are found by id (`#products`, `#scopes`, `#login`).
- Production shows its own key and secret. Keys are read only at `/sandbox/<sid>`.
- In the scopes pop-up the button sits three levels above the picture; one level short and the pop-up was closed with nothing added.
- Direct Post adds `video.publish` by itself; only profile, stats and list are added by hand.

## Guards
Never submit for review, press "Add account", sign in, or press "Send code" for the user.
Never close a pop-up by itself while something in it is still to be chosen.

## Not yet checked
Sign-up after "Send code", the account list after "Add account" (the panel keeps a "My account is added: next" button), and a real post.
