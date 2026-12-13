---
name: "Moment"
description: "Apple HIG iOS 18 design system with a warm, intimate, photo-first Gen Z aesthetic for couples and close friends."
---

## Overview

Moment is a home-screen photo widget and intimate messaging app for couples and close friends. Built on Apple's Human Interface Guidelines (iOS 18) with a warm, glowy, and playful Gen Z layer, the system keeps the interface quiet so candid photos remain the hero. Frosted glass surfaces, generous rounded corners, and a single warm coral-to-peach sunset gradient reserved strictly for primary actions create a calm, private space free of feeds, likes, or clutter.

## Colors

The palette pairs warm neutral grounds—off-white in light mode and deep soft black in dark mode—with frosted translucent surfaces. A warm coral-to-peach sunset gradient (`brand-coral` to `brand-peach`) is reserved for primary calls to action, the camera shutter ring, and the active tab, while soft lilac marks unread moments and counts.

- **Brand gradient (`brand-coral` → `brand-peach`):** Reserved strictly for primary actions (pill buttons, camera shutter ring, active tab). Use at most one gradient per screen.
- **Lilac (`accent`):** Highlights, unread indicator dots (always paired with bold text), and `+N` photo count badges.
- **Glass surfaces:** `surface` rendered at 70% opacity with backdrop blur (`backdrop-blur-xl`), never heavy borders or harsh drop shadows.

```yaml
colors:
  brand-coral: "#FF6B6B"
  brand-peach: "#FFB38A"
  light:
    background: "#FAF8F6"
    on-background: "#111114"
    surface: "#FFFFFF"
    surface-container: "#F2EFEA"
    on-surface: "#111114"
    on-surface-muted: "#6E6E73"
    primary: "#D63B41"
    on-primary: "#FFFFFF"
    accent: "#B79CFF"
    on-accent: "#111114"
    success: "#34C759"
    on-success: "#111114"
    error: "#FF3B30"
    on-error: "#111114"
  dark:
    background: "#0B0B0F"
    on-background: "#F5F5F7"
    surface: "#1C1C22"
    surface-container: "#26262E"
    on-surface: "#F5F5F7"
    on-surface-muted: "#A1A1A6"
    primary: "#FF6B6B"
    on-primary: "#111114"
    accent: "#C7B3FF"
    on-accent: "#111114"
    success: "#30D158"
    on-success: "#111114"
    error: "#FF453A"
    on-error: "#111114"
```

## Typography

Designed to mirror Apple's SF Pro and SF Pro Rounded with Dynamic Type scaling. **Plus Jakarta Sans** carries clean iOS-native hierarchy for navigation titles, chat names, messages, and timestamps, while **Nunito** provides warm, rounded letterforms for photo captions and the Moment wordmark.

```yaml
typography:
  display-brand:
    fontFamily: "Nunito"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.5px
  large-title:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 41px
    letterSpacing: -0.4px
  large-title-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.3px
  title-2:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  footnote:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  caption-photo:
    fontFamily: "Nunito"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.1px
```

## Layout & Spacing

Mobile layouts adapt fluidly from iPhone SE (`375px`) to iPhone Pro Max (`440px`) with `16px` horizontal screen margins, respecting top status bar and bottom home indicator safe areas. Photo cards span ~90% width on compact phones and ~80% width on standard/Pro Max phones. On iPad and desktop web, layouts transition to a two-column split view (chats list on the left, active chat on the right, photo cards max `480px` wide) with `24px+` margins. Every interactive tap target is at least `44px × 44px`.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  page-margin: 16px
  page-margin-wide: 24px
```

## Elevation & Depth

Depth is communicated through **Apple Materials-style frosted glassmorphism** rather than heavy drop shadows or hard borders. Navigation bars, floating tab bars, widget sender pills, and private "scratch to reveal" overlays use `70%` opacity surface fills paired with `backdrop-blur-xl` and ultra-subtle hairline translucency. Text overlaid directly on photography always sits on a frosted glass pill or carries a soft dark legibility scrim to guarantee ≥ 4.5:1 contrast.

## Shapes

Generous, pillowy iOS corners soften the entire interface: `24px` on glass cards and sheets, `20px` on shared photo cards, full-pill radii (`9999px`) on buttons and input bars, and continuous iOS widget corners on home-screen widgets.

```yaml
rounded:
  sm: 8px
  md: 12px
  photo: 20px
  card: 24px
  pill: 9999px
  full: 9999px
```

## Motion & Micro-interaction

Motion feels springy, soft, and unhurried (250–400 ms). Photos arrive in chat or on widgets with a gentle fade and scale-in; sending pulses the shutter button before showing a brief "sent ✓" confirmation; scratch-to-reveal clears the frosted blur beneath the finger. All animations respect `prefers-reduced-motion` by falling back to simple opacity fades.

```yaml
motion:
  tap-feedback:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  photo-arrive:
    duration: 320ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  sheet-enter:
    duration: 380ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Intimate, warm, and playfully understated—like a note passed between two people. Avoid corporate phrasing, marketing buzzwords, or social-media metrics.
- **Capitalisation:** Sentence case for micro-copy, captions, and empty states ("nothing new yet... go make one", "no moments yet, send the first one"); Title Case only for standard iOS screen titles ("Chats", "Find people").
- **Terminology:** Always say "moment" (not "post", "snap", or "story") and "chat" (not "thread" or "DM").
- **Empty & privacy states:** Short, inviting lowercase prompts ("scratch to reveal", "new moment ♥ tap to reveal", "sent ✓").
- **Timestamps:** Compact relative times (`2m`, `14m`, `1h`, `Yesterday`) using `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Avatar** → `@components/avatar.html` — `avatar-image`, `avatar-editable`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

## Do's and Don'ts

- **Do** let candid photos fill the space and keep chrome quiet.
- **Do** use native iOS patterns (large titles, glass tab bar, switches, safe areas, 44pt minimum tap targets).
- **Do** keep the coral-to-peach gradient for primary actions only (at most one gradient per screen).
- **Do** pair unread indicator dots with bold sender names so colour is never the sole signal.
- **Don't** add feeds, likes, follower counts, or public profiles.
- **Don't** put long text on widgets or design swipe gestures inside iOS widgets (taps and buttons only).
