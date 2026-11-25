# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Friends who play together online: one person hosts a room, the others join with a room code, on desktop (keyboard or gamepad) or on phones and tablets (touch). Casual, social sessions; also local multi-player on one machine and solo play against CPU opponents.

## Product Purpose
"smash!!!" is a Smash-style 2.5D arena brawler for the browser (React, TypeScript, three.js via react-three-fiber, rapier physics, Zustand). Players pick a character and a stage, fight for stocks or knockouts, and see a victory cutscene and results. It exists so a group of friends can fight with their favorite characters from games, anime, and internet culture. Success is a smooth match where everyone sees the same thing, controls feel right on their device, and each character plays like its source work.

## Positioning
- A very large roster (118+ characters) drawn from games, anime, and internet memes.
- Movesets that stay faithful to each source work while remaining strong.
- 2.5D brawling with host-relay online play, mixing desktop, gamepad, and phone players in one room.
- Character-specific mechanics (for example magic HP, chargeable moves, per-character gauges).

## Operating Context
- Host-relay online: the host runs the simulation and broadcasts state; guests send inputs. Guests cannot pause, resume, restart, or change lobby steps; they follow the host.
- Input: keyboard is for P1 only (WASD plus arrow keys for actions, rebindable); other players use gamepads; touch controls on phones, with adjustable button layout.
- Modes: stocks or knockout-target matches, team battles, timed matches with Sudden Death, CPU levels shown as colored Lv.N (blue, green, yellow, orange, red).
- The dev server is Vite on port 5173; the Windows launcher is `開始遊戲.bat`.

## Capabilities and Constraints
- All interface copy is currently Traditional Chinese (zh-TW). Multi-language support is wanted later, scoped to exactly three languages: Traditional Chinese (zh-TW), Japanese (ja), and English (en). Avoid baking text into images or layouts that cannot grow, and design for Japanese and English text lengths as well as Chinese.
- Desktop and mobile interfaces are handled separately: desktop-only changes must not alter mobile and vice versa (Tailwind `pointer:fine` and `pointer:coarse` variants).
- No emoji in the game interface. Faction and series icons in `src/game/series.ts` are the only exception; other icons are vector icons from `Icon.tsx`.
- Character moves must match their source work, but stay strong.
- Verification today is type-checking only; real play on phones is not part of the loop.

## Brand Commitments
Game name is "smash!!!". Character names and moves follow their source works. Credits for third-party assets are kept in `CREDITS.md`.

## Evidence on Hand
- `CREDITS.md` for third-party asset credits; sound effects and BGM files in `public/` (sources noted in `src/game/audio.ts` and `CREDITS.md`).
- `角色技能總表.md` lists every character's skills.
- No user testimonials, analytics, or public player counts exist; do not invent any.

## Product Principles
1. Everyone in a room must see the same match: state shown on a guest screen should match the host's.
2. Each device gets an interface made for it, not a shrunken copy of another.
3. Characters are recognizable and faithful to their source, and strong enough to be fun.
4. Interface text stays readable at the distance and size each device is used at; icons are vector, never emoji.
5. Anything that depends on language must be able to take Traditional Chinese, Japanese, and English.

## Accessibility & Inclusion
No formal standard was specified. Known needs: text must stay legible on both a desktop monitor and a phone held in landscape; controls must work with keyboard, gamepad, or touch.
