# Nany Social

A Chrome extension that walks non-technical people through getting the API credentials needed to
auto-publish to social platforms. A side panel gives one instruction at a time, the button to press
lights up on the platform's own page, and the extension does the steps that involve no decision.

**Status:** Facebook works end to end on test pages and is being tried on the real site.
Instagram, YouTube, LinkedIn, X and TikTok are listed as "Coming soon".

## What a user does

1. Click the Nany Social icon and choose **Facebook**.
2. Follow the panel. **Blue "Clicking…"** means the extension is acting.
   **Pink "Your turn: click here"** means you are.
3. Copy the App ID, then click **Show** next to the App secret.
4. A green tick shows the **App ID** and **App Secret**, each with a Copy button. Copy them into Nany Social.

The user always handles login, passwords, checking the app name, "Show", and copying the keys.
The app is created automatically only after they tick that they accept Meta's terms.

## Privacy

- Nothing is sent to any server.
- The App ID and Secret are saved in the extension's own storage on this computer for 7 days, or until
  the user presses "Delete from this computer". Web pages cannot read that storage.
- The saved copy is base64 encoded. **This is not encryption**: anyone with access to the browser
  profile can decode it.
- Expired keys are removed the next time the extension runs.
- The extension never reads or types passwords.
- It runs only on `developers.facebook.com`; `www.facebook.com` access is used to notice the login page.

## Install from source

Needs Node.js 22 or later.

```bash
corepack pnpm install
corepack pnpm build        # output in .output/chrome-mv3
```

Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select
`.output/chrome-mv3` (a hidden folder; press Ctrl+H in the file chooser on Linux).
After a rebuild, reload the extension, refresh the Facebook tab and reopen the side panel.

## Development

```bash
corepack pnpm dev          # development build with reload
corepack pnpm compile      # type check
corepack pnpm test         # build, then run both browser tests
```

The tests need Playwright's Chromium (`npx playwright install chromium`).

Stack: [WXT](https://wxt.dev), React, TypeScript, Tailwind CSS 4, shadcn/ui.

Before changing anything, read [AGENTS.md](AGENTS.md): the product philosophy, how the code works,
what is verified and what is not.

## Credits and license

MIT, see `LICENSE`. Started from
[create-sidepanel-extension](https://github.com/evanlong-me/create-sidepanel-extension), commit `ae8b79d`.
