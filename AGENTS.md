# Design & UI Memory — Orbis Winter Games (Krillion.io Retro Pixel-Arcade Style)

## Hard Rules (MUST follow in every future edit)

1. **Keep the exact Krillion.io retro pixel-arcade style — do NOT "modernize" or redesign UI/UX on your own.**
   - **Corners:** Sharp `0px` corners on panels, cards, buttons, inputs, and badges. Do NOT introduce `rounded-xl`, `rounded-2xl`, `rounded-full` pills, or SaaS bento cards.
   - **Surfaces:** Use the existing CSS classes `.arcade-panel`, `.arcade-panel-cyan`, `.arcade-panel-pink`, `.arcade-panel-gold` with solid dark backgrounds (`rgba(10, 18, 36, 0.94)`), solid `2px` borders, and hard offset drop shadows (`0 4px 0 #040710`). Do NOT add `backdrop-filter: blur(...)` / glassmorphism (`glass-pill`, `glass-input`).
   - **Buttons:** Use `.kahoot-btn` with solid flat color fills (`.kahoot-red`, `.kahoot-blue`, `.kahoot-yellow`, `.kahoot-green`, `.kahoot-cyan`, `.kahoot-violet`), `2px` borders, and hard bottom bevel shadows (`0 4px 0 #040710`). Do NOT switch them to soft gradients or rounded pill buttons.
   - **Titles & Text:** Keep `.pixel-glitch-title` and `.pixel-glitch-sm` with the cyan (`#00e5ff`) / magenta (`#ff2e74`) pixel chromatic split and hard `#040710` drop shadow.
   - **Dividers & Overlays:** Keep `.krillion-divider` (dashed uppercase section headers) and `.crt-scanlines` overlay.
   - **Color Palette:** Dark navy backdrop (`#050a14`), cyan (`#00e5ff`), magenta/red (`#ff2e74`), gold (`#ffd166`), green (`#10e58f`), border blue (`#223863`).
   - **Typography:** `Chakra Petch` / `Be Vietnam Pro` for display/body and `.font-pixel` for pixel labels.

2. **Do NOT add random floating/jumping mascots or distracting ambient character animations.**
   - Do NOT re-add `showSwimmingArky` or any floating/bouncing Arky/character sprite to `PixelWinterBackdrop` or `HomePage`.
   - Keep `PixelWinterBackdrop` limited to static pixel sky/mountains/trees/garland + subtle canvas snow + CRT scanlines.

3. **Scope discipline.**
   - Only modify UI/styling when explicitly requested by the user.
   - Never apply unsolicited "UI/UX upgrades" across pages.
