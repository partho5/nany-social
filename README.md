# Nany Social

Browser side panel that guides you through creating developer accounts on social platforms and finding their API key pages.

Stack: WXT, React, TypeScript, Tailwind CSS 4, shadcn/ui.

## Run

```bash
corepack pnpm install
corepack pnpm dev      # development with reload
corepack pnpm build    # output in .output/chrome-mv3
corepack pnpm compile  # type check
```

To load a build: open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `.output/chrome-mv3`.

## Credits

Started from [create-sidepanel-extension](https://github.com/evanlong-me/create-sidepanel-extension) (MIT, see `LICENSE`), commit `ae8b79d`.
