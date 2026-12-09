# Instagram: getting an Instagram App ID and Instagram App Secret

Recorded 2026-12-09 on developers.facebook.com, English UI, read-only on an account that already had Meta apps
(nothing was created: the create-app wizard was stopped at its overview). No keys, app IDs or personal details are stored here.

**seen** = looked at on the real site; **assumed** = from Meta's documentation, not seen. The owner tests the assumed parts.

## Which Instagram

Postiz has two Instagram connections (docs.postiz.com/providers/instagram):

| | Facebook Business | **Standalone (chosen)** |
|---|---|---|
| Needs | Instagram linked to a Facebook Page | A professional (Business or Creator) Instagram account |
| Keys | the Meta app's own App ID / Secret (`FACEBOOK_APP_*`), same as the Facebook guide | its own **Instagram App ID / Secret** (`INSTAGRAM_APP_*`) |
| Redirect | `/integrations/social/instagram` | `/integrations/social/instagram-standalone` |

The guide does Standalone: the same two-value result as every platform, no Facebook Page needed. Callback: `callbackUrl('instagram-standalone')`.
If someone wants the Facebook Business kind, the existing Facebook guide's keys already are those keys, plus the Instagram permissions and the
`/integrations/social/instagram` redirect.

## Journey

| # | Page | What happens | How known |
|---|---|---|---|
| 1 | `/apps/creation/` App details | Same as Facebook: `App name`, then `Next` | seen |
| 2 | Add use cases | Card **`Manage messaging & content on Instagram`** is not among "Featured"; it shows under the filter `All (20)`. Postiz's docs say app type "Other", which Meta now labels "going away soon" | seen |
| 3 | Business | `I don't want to connect a business portfolio yet.` (same as Facebook) | seen |
| 4 | Requirements | "No requirements identified." `Next` | seen |
| 5 | Overview | `Create app` accepts the Meta Platform Terms (user's tick) | seen (not pressed) |
| 6 | After creation: dashboard `/apps/ID/dashboard/` | The row `Customize the Manage messaging & content on Instagram use case` | assumed (wording follows Facebook's) |
| 7 | `/apps/ID/roles/roles/` | Button `Add People`; dialog roles seen on a Pages app: Administrator, Developer, Tester, Analytics User. **`Instagram Tester`** is expected in an app with the Instagram use case; the user then accepts the invitation in Instagram (`instagram.com/accounts/manage_access/`) | page and button seen; the Instagram Tester role assumed |
| 8 | Use case → `API setup with Instagram login` → step 3 `Set up Instagram business login` → `Business login settings` | Field `OAuth redirect URIs`, `Save`; **Instagram App ID** and **Instagram App Secret** (with `Show`) are in the same section. Meta may add a trailing slash to the saved address | assumed (Meta's documentation) |

## Decisions

- Testers come first (right after the app is made), because the final screen appears as soon as the keys are read.
  The dashboard shows the testers step until the user continues with `?nany=customize` in the address (a stateless marker).
- Posting needs advanced permissions approved by app review in the end; until then only accounts with a role on the app can connect (Postiz docs).
  The guide does not do app review.
- The guide reads the Instagram App ID and Secret from boxes or from plain text near their labels, and falls back to paste boxes asking for both.

## Things that bite

- Facebook and Instagram share `developers.facebook.com`, so one content script (`entrypoints/meta.content.ts`) hosts both guides and every
  panel message names the platform. Two scripts on one page would both answer and draw two highlights.
- The create-app screens, the password dialog and the reveal-the-secret step live in `lib/guide/meta.ts`, shared with Facebook.
- Do not click `Create app` while recording: it accepts Meta's terms for the user.
