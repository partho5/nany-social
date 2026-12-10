# Nany Social

A Chrome extension that walks non-technical people through getting the API credentials needed to
auto-publish to social platforms. A side panel gives one instruction at a time, the button to press
lights up on the platform's own page, and the extension does the steps that involve no decision.

**Status:** Facebook works end to end on test pages and is being tried on the real site.
YouTube (Google Cloud Client ID and Secret) works on test pages and is waiting for a first real-site run. Instagram goes through the Facebook app: it shows the same keys and gets its green tick when Facebook is connected.
Threads is set up during the Facebook run, in the same Meta app, with its own two keys (untick "Also set up Threads" if you have no account); not yet run on the real site by the owner.
LinkedIn Personal works on test pages and its keys were proven on the real site. TikTok (personal, a Sandbox app) works on the real developer portal, from creating the app to the saved keys.
X (OAuth 2.0 Client ID and Secret) works on test pages built from the real console and is waiting for a first real-site run; X charges for each post.
X is listed as "Coming soon".

## What a user does

1. Click the Nany Social icon and choose **Facebook** (also covers Instagram and Threads) or **YouTube**.
2. Follow the panel. **Blue "Clicking…"** means the extension is acting.
   **Pink "Your turn: click here"** means you are.
3. Where a platform wants a logo, the extension adds the Nany Social one.
4. A green tick shows the two values (**App ID** and **App Secret**; for YouTube **Client ID** and **Client Secret**), each with a Copy button. Copy them into Nany Social.

On YouTube, Google shows the Client Secret only once, in the pop-up after "Create"; keep the panel open and the extension reads it there.

The user always handles sign-up, login, passwords, adding their own account, and copying the keys.
The app is created automatically only after they tick that they accept the platform's terms.

## Privacy

- Nothing is sent to any server.
- The App ID and Secret are saved in the extension's own storage on this computer for 7 days, or until
  the user presses "Delete from this computer". Web pages cannot read that storage.
- The saved copy is base64 encoded. **This is not encryption**: anyone with access to the browser
  profile can decode it.
- Expired keys are removed the next time the extension runs.
- The extension never reads or types passwords.
- It runs only on `developers.facebook.com`, `console.cloud.google.com`, `www.linkedin.com`,
  `developers.tiktok.com` and `console.x.com`; `www.facebook.com`, `accounts.google.com`, `www.tiktok.com` and `x.com` access is used to notice the login pages.

## Install from source

Needs Node.js 22 or later.

```bash
corepack pnpm install
corepack pnpm build        # output in .output/chrome-mv3
```

Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and select
`.output/chrome-mv3` (a hidden folder; press Ctrl+H in the file chooser on Linux).
After a rebuild, reload the extension, refresh the platform's tab and reopen the side panel.

## Development

```bash
corepack pnpm dev          # development build with reload
corepack pnpm compile      # type check
corepack pnpm test         # build, then run all browser tests
```

The tests need Playwright's Chromium (`npx playwright install chromium`).

Stack: [WXT](https://wxt.dev), React, TypeScript, Tailwind CSS 4, shadcn/ui.

Before changing anything, read [AGENTS.md](AGENTS.md): the product philosophy, how the code works,
what is verified and what is not.

## Credits and license

MIT, see `LICENSE`. Started from
[create-sidepanel-extension](https://github.com/evanlong-me/create-sidepanel-extension), commit `ae8b79d`.
