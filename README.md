# Nany Social

Browser side panel that guides you through creating developer accounts on social platforms and finding their API key pages.

Stack: WXT, React, TypeScript, Tailwind CSS 4, shadcn/ui.

## Code

- `lib/guide/types.ts`: the step structure shared by all platforms.
- `lib/guide/facebook.ts`: Facebook steps and selectors.
- `lib/guide/dom.ts`, `lib/guide/highlight.ts`: finding, filling and highlighting elements.
- `lib/guide/auto.ts`: when the guide does a step itself ("Click for me").
- `lib/config.ts`: product name and the suggested app name.
- `lib/platforms.ts`: the platforms on the first screen.
- `docs/facebook-flow.md`: the screens as observed.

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
