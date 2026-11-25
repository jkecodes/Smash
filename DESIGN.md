---
name: smash!!!
description: 2.5D arena brawler for friends, a black-and-yellow arcade versus lobby.
colors:
  action-yellow: "#fde047"
  action-yellow-hover: "#fef08a"
  action-yellow-deep: "#facc15"
  void: "#000000"
  chrome-black: "#111113"
  surface-charcoal: "#18181b"
  graphite: "#27272a"
  dim-grey: "#52525b"
  greyple: "#a1a1aa"
  fog: "#d4d4d8"
  off-white: "#f4f4f5"
  snow: "#ffffff"
  p1-red: "#ff4d4d"
  p2-blue: "#3d9bff"
  p3-silver: "#e2e8f0"
  p4-green: "#4ade80"
  p5-orange: "#fb923c"
  p6-cyan: "#22d3ee"
  p7-violet: "#c084fc"
  p8-pink: "#f472b6"
  team-a-red: "#ef4444"
  team-b-blue: "#3b82f6"
  team-c-yellow: "#eab308"
  team-d-green: "#22c55e"
  signal-green: "#57f287"
  signal-orange: "#fda220"
  signal-red: "#de2761"
  signal-cyan: "#00b0f4"
typography:
  display:
    fontFamily: "'Segoe UI', system-ui, sans-serif"
    fontWeight: 900
  body:
    fontFamily: "'Segoe UI', system-ui, sans-serif"
    fontWeight: 600
rounded:
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
components:
  button-primary:
    backgroundColor: "{colors.action-yellow}"
    textColor: "{colors.void}"
    rounded: "{rounded.lg}"
  button-primary-hover:
    backgroundColor: "{colors.action-yellow-hover}"
  button-secondary:
    backgroundColor: "{colors.snow}"
    textColor: "#09090b"
    rounded: "{rounded.lg}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.snow}"
    rounded: "{rounded.lg}"
---

# Design System: smash!!!

## Overview

**Creative North Star: "The Arcade Versus Lobby"**

The interface is a black room lit by one yellow signal. Everything sits on near-black, panels are translucent black with a thin white edge so the 3D arena or a stage preview stays visible behind them, and the only warm color asked to carry action is yellow. Players and teams are told apart by their own colors (P1 to P8, teams A to D), not by yellow, so a screen with eight fighters never has two competing accent systems.

Type is heavy and fast: black-weight, italic, uppercase for names, banners and results; plain semibold for menus and labels. The mood is a fighting-game character select, not a settings app: big names, big slots, quick slide-and-pop entrances. The confirmed direction is sharp and slanted. Skewed panels and banners are already the signature in the VS screen, ultimate banners, and results; the day-to-day chrome (pills, cards, modals) is still mostly rounded and is where the direction is least realized.

Desktop (fine pointer) and touch (coarse pointer) are designed separately. Desktop gets larger type and wider layouts; touch keeps compact layouts and big hit areas. Neither side's changes may spill into the other.

**Key Characteristics:**
- Near-black surfaces with one yellow action color; player and team colors do all identification.
- Translucent dark panels with a hairline white border over live 3D or stage art.
- Heavy italic uppercase for names, banners and results; semibold for working UI.
- Skewed, fast entrances (slide, pop, slam) for versus, ultimate, and results moments.
- Vector icons only; the single exception is series and faction icons.
- Text must stay readable on both a desktop monitor and a phone held in landscape.

## Colors

A near-black ground, one yellow, and two families of identity colors.

### Primary
- **Action Yellow** (#fde047): the only action color. Primary buttons, selected states, key headings, and focus emphasis. Hover lifts to **Pale Action Yellow** (#fef08a); **Deep Action Yellow** (#facc15) is the pressed or edge tone.

### Secondary (identity colors, not accents)
- **Player colors** (P1 #ff4d4d, P2 #3d9bff, P3 #e2e8f0, P4 #4ade80, P5 #fb923c, P6 #22d3ee, P7 #c084fc, P8 #f472b6): the badge, ring, name tag and card tint of each fighter. In team matches the team color replaces the player color on tags and scoreboard.
- **Team colors** (A #ef4444, B #3b82f6, C #eab308, D #22c55e).

### Tertiary (state signals)
- **Signal Green** (#57f287), **Signal Orange** (#fda220), **Signal Red** (#de2761), **Signal Cyan** (#00b0f4): status and feedback colors defined in `src/index.css`. CPU level text is colored from low to high as blue, green, yellow, orange, red.

### Neutral
- **Void** (#000000): page ground and cutscene backgrounds.
- **Chrome Black** (#111113) and **Surface Charcoal** (#18181b): app chrome and solid surfaces.
- **Graphite** (#27272a): borders on light buttons and dividers.
- **Dim Grey** (#52525b), **Greyple** (#a1a1aa), **Fog** (#d4d4d8), **Off White** (#f4f4f5), **Snow** (#ffffff): text, from muted to full.
- Panels over art use black at 60 to 85% opacity with a white border at 10 to 25% opacity.

### Named Rules
**The One Signal Rule.** Yellow means "do this" or "this is selected." Fighter identity is never yellow-only; use the player or team color.
**The Hairline Rule.** Panels are separated from the arena by a thin translucent white border, not by shadow or a solid light edge.

## Typography

**Display Font:** Segoe UI (with system-ui, sans-serif)
**Body Font:** Segoe UI (with system-ui, sans-serif)

**Character:** One family, two attitudes. Black-weight italic uppercase for the arcade voice; semibold sentence-case for the working UI. No decorative fonts.

### Hierarchy
- **Display** (900, italic, uppercase, large with a thick text stroke on VS and result names): character names on the VS screen, WINNER banners, SUDDEN DEATH.
- **Headline** (900, 1.5 to 2.5rem): screen titles, results headings.
- **Title** (700 to 900, about 1rem to 1.25rem): card names, modal titles, section titles in the guide.
- **Body** (600, about 0.8 to 1rem): menu rows, settings, help text. On desktop with a fine pointer and width at least 900px, text styled at 7 to 11px is forced larger by `src/index.css`.
- **Label** (700 to 900, 0.6 to 0.75rem, uppercase for tags like P1, WIN, MVP): chips, badges, status pills.

### Named Rules
**The Small Text Floor Rule.** Do not ship 7 to 11px text on desktop; the global override exists because small text was the most repeated complaint. Touch layouts keep their compact sizes.

## Layout

Full-viewport single screens (menu, stage select, character select, battle HUD, pause, results) with no page scroll (`overflow: hidden`, dynamic viewport height). Rosters and stage pickers are dense card grids: character select runs roughly 9 columns on small screens up to 12 to 14 on wide ones; stage select is 5 to 6 columns, with more on touch. Desktop uses wide modals (help up to 88rem, game settings in a single column); touch uses compact stacks. Responsive branching is by pointer type first (`[@media(pointer:fine)]` and `[@media(pointer:coarse)]`), then by width. Gaps are small (0.125 to 1.25rem) so many cards fit.

The battle HUD floats over the arena: fighter cards at the bottom, a team or kill scoreboard and match clock at the top center, touch controls at the lower left and right.

## Elevation & Depth

Flat by default. Depth comes from translucency and blur over live art, not from shadow: panels are black at 60 to 85% with `backdrop-blur`, and the stage preview shows through. Shadows are small and appear on floating chips and cards (`shadow-md` to `shadow-xl`). Ultimate and victory moments add depth with glow, additive light and flashes, not with layered cards.

### Named Rules
**The Glass Not Shadow Rule.** A surface over the arena is distinguished by opacity, blur, and a hairline border. If a panel needs more separation, darken it; don't add a bigger shadow.

## Shapes

The intended language is sharp and slanted. In practice there are two layers:
- **Slanted layer (signature):** VS panels, ultimate banners, the results slam, and the loading bar entrance use `skewX(-10deg)` to `skewX(-12deg)` and fast slide-ins.
- **Rounded layer (current chrome):** most chrome uses large radii: pills (`rounded-full`) for chips and tags, 12px for buttons, 8 to 16px for cards and modals. This layer is where the stated sharp direction is least applied; new surfaces should lean to the slanted layer, and changes to existing chrome should move toward it, not away.

## Components

### Buttons
- **Shape:** 12px radius.
- **Primary:** Action Yellow fill, black text, brightens to Pale Action Yellow on hover. One per screen.
- **Secondary:** white fill, near-black text, 1px graphite border.
- **Ghost:** transparent, white text, 1px border at 35% white; border turns yellow and fill goes to 12% white on hover.
- **Transition:** 150ms on color and transform.

### Chips and pills
- **Style:** fully rounded, small caps-like bold labels. Player badges use the player color with black text; status pills (選擇中, 已選擇, WIN, MVP) are solid colored; the CPU level is colored text only.
- **State:** selected states move to a solid fill; unselected are translucent white.

### Cards / Containers
- **Corner Style:** 12 to 16px (large modals up to 24px).
- **Background:** black at 60 to 85% opacity with backdrop blur.
- **Border:** 1px white at 10 to 25% opacity.
- **Internal Padding:** compact (6 to 16px); desktop adds more.

### Character and stage cards
Square thumbnail, name below, owner badges (P1 to P8) stacked on the card; the random card replaces the thumbnail with a dedicated random mark. Selected card has a colored ring in the owner's color.

### Fighter card (battle HUD)
Portrait, name, damage percent, stocks, and magic or energy bars; tinted by player or team color; compact on touch.

### Touch controls
Round buttons arranged in an arc on the right (up jump, right attack, down special or ultimate, left shield) plus a small grab button on the left and a dynamic joystick; the layout and button sizes are user-adjustable. When the ultimate is ready the special button becomes a glowing ultimate button.

### Modals
Fixed full-screen overlays at high z-index with a dark backdrop, a centered dark card, and a clear close button; desktop sizes are larger than touch.

### Navigation
A small top header with the profile chip, online lobby bar with avatars, and a two-step stage-then-character flow shown as pills. Online guests follow the host's step and cannot change it.

## Do's and Don'ts

### Do:
- **Do** use Action Yellow (#fde047) only for the primary action and selected emphasis.
- **Do** identify fighters by their player or team color, in badges, rings, tags and scoreboard.
- **Do** build desktop and touch separately with the pointer-type variants; test that one side's change does not alter the other.
- **Do** use vector icons from `Icon.tsx`; series and faction icons are the only emoji-like exception.
- **Do** keep panels translucent black with a hairline white border over art.
- **Do** lean new surfaces toward slanted, sharp forms and fast slide or pop entrances, matching the VS and result screens.
- **Do** respect `prefers-reduced-motion`; entrance animations already have reduced-motion overrides.

### Don't:
- **Don't** use emoji in the game interface.
- **Don't** make yellow the only way to tell fighters apart.
- **Don't** add heavy drop shadows to panels over the arena.
- **Don't** ship desktop text below the forced minimum (7 to 11px is raised by the global override).
- **Don't** let a desktop-only layout change reach touch devices, or the reverse.
- **Don't** hard-code Traditional Chinese text into images or fixed-width layouts; more languages are wanted later.
