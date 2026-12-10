# Threads flow

Threads lives in the same Meta app as Facebook, as the use case "Access the Threads API", with **its own app ID and secret**.
The Facebook guide collects both pairs in one run (owner's decision, 2026-12-10). Seen on the real site that day; a test app was created.

| # | Screen | State | What the guide does |
|---|---|---|---|
| 1 | My Apps | seen | An app with our name is opened instead of a new one; several: the user picks. "Make a new app instead" creates one |
| 2 | Creation, "Add use cases" → Content management | seen | Ticks "Manage everything on your Page" and "Access the Threads API" (both allowed). Cards show no ticked state; "N use cases added" counts |
| 3 | App without Threads: `/apps/ID/use_cases/` → "Add use cases" → card → "Save" | seen (not saved) | Only on the Threads path (`?nany=threads`) |
| 4 | `…/use_cases/customize/?use_case_enum=THREADS_API` | seen | "Add" for `threads_content_publish`, `threads_manage_insights`, `threads_manage_replies` (`threads_basic` is there) |
| 5 | `…/customize/settings/?use_case_enum=THREADS_API` | seen, address saved on the test app | "Redirect Callback URLs", Enter, "Save". "Uninstall" and "Delete Callback URL" are **not required** |
| 6 | `/apps/ID/roles/roles/` → "Add People" → "Threads Tester" | seen up to the username box | The user types their username and picks it; "Add" |
| 7 | Accept on Threads: Settings → Account → Website permissions → Invites | from Meta's docs, **not seen** | The user's step; "I accepted the invitation" |
| 8 | Settings again: "Show" next to "Threads app secret" | seen, **not pressed** | Reads both values; paste box if it cannot |

Then the Facebook keys (settings/basic) come last, because the final screen appears when they are read.

## Choices
- "Also set up Threads" in the panel, on by default; unticked, nothing of Threads is touched.
- The Threads tile (third) shows its own keys. If Facebook is saved without Threads, it adds Threads to that app; if neither, "Connect Facebook first".
- No app review: the invited tester account can connect. Anyone else needs Meta's review and a published app.
- A private Threads profile has to reconnect after 90 days.

Server: `threads.provider.ts` unchanged (`THREADS_APP_ID`, `THREADS_APP_SECRET`, `callbackUrl('threads')`).
