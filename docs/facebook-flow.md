# Facebook: getting App ID and App Secret

Recorded 2026-12-08 on developers.facebook.com, English UI. No secrets or account details are stored here.

## Create the app

Start: `https://developers.facebook.com/apps/`

| # | Screen | User action | Highlight (visible words) |
|---|---|---|---|
| 1 | My Apps | Click | `Create App` |
| 2 | App details | Enter app name (max 30 characters); contact email is pre-filled | `App name` field, then `Next` |
| 3 | Add use cases | Filter, tick, continue | `Content management`, then the checkbox of `Manage everything on your Page`, then `Next` |
| 4 | Business | Choose a portfolio or skip | `I don't want to connect a business portfolio yet.`, then `Next` |
| 5 | Publishing requirements | Continue | `Next` |
| 6 | Overview | Accepts Meta Platform Terms and Developer Policies | `Create app` |

Screens 2 to 6 share one URL (`/apps/creation/`), so the guide must tell them apart by page content.
`Next` stays disabled until the screen is complete.

After `Create app`: a dialog `Please re-enter your password` with `Submit`. The guide tells the user to type their password and press `Submit`; the extension never touches that field.

Then: `/apps/<app-id>/dashboard`, with the row `Customize the Manage everything on your Page use case`.

## Get the keys

URL: `/apps/<app-id>/settings/basic/` (menu: `App settings` > `Basic`)

- `App ID`: read-only field.
- `App secret`: masked, with a `Show` button.
- The Threads section below has its own `Threads app ID` and `Threads app secret`; the guide must not pick those.
- `Privacy policy URL` is on this page and was empty on an unpublished app that already shows its ID and secret.

## Permissions (only needed for posting, not for the keys)

Menu: `Use cases` > `Customize` on `Manage everything on your Page`.
URL: `/apps/<app-id>/use_cases/customize/?use_case_enum=PAGES_API`

Each permission is a table row with a `+ Add` button, or `Actions` once added. One click adds it, with no confirmation.
Required: `business_management`, `pages_manage_engagement`, `pages_manage_posts`, `pages_read_engagement`, `pages_show_list`, `read_insights`. Some are already added on a new app. A tour popup (`Take tour` / `Done`) can cover the list.

## How the page is built

- Buttons are `div[role=button]`; match by visible text.
- Inputs have labels (`App name`, `App ID`, `App secret`); radios are labelled by their text.
- A use case card is a `role=button` labelled by its title. It exposes no ticked state; `Next` becoming enabled is the signal.
- Disabled buttons use `aria-disabled="true"`.
- The business option uses a curly apostrophe (`don’t`).

## Callback URL

Menu: `Facebook Login for Business` > `Settings`. URL: `/apps/<app-id>/business-login/settings/`

- Field `Valid OAuth Redirect URIs`: type the address and press Enter, then `Save Changes`.
- `Save Changes` looks the same with or without unsaved edits, so the guide tracks edits itself.
- The same applies to `Save changes` on the Basic settings page, where `Privacy policy URL` is entered.
