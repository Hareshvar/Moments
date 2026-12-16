# Moment

**The fastest way to share the moment you're in with the few people you want to share it with.**

Moment is a home-screen photo widget for couples. Tap the widget, take a photo, add a line, and it lands on your partner's home screen. They reply the same way. Every moment also collects in a private chat, and a privacy mode keeps photos frosted until you scratch them clear.

> Portfolio project: product definition, design and a working prototype on iPhone, built with Expo, Supabase and Claude Code on a Windows laptop.

<!-- Screenshots: add the images listed in docs/screenshots/README.md -->
| Widget | Chat | Scratch to reveal | Camera |
| --- | --- | --- | --- |
| ![Home-screen widget](docs/screenshots/widget.png) | ![Chat](docs/screenshots/chat.png) | ![Scratch to reveal](docs/screenshots/scratch.png) | ![Camera](docs/screenshots/camera.png) |

**Demo video:** [watch the core loop](docs/demo.md): new photo on the widget → tap → scratch → reply → it lands on the partner's widget.

## The problem

Sharing a small moment with your partner takes too many steps: unlock, open WhatsApp, find the chat, open the camera, shoot, send. By then the moment has passed. Chat apps are also built for everyone you talk to, so a "thinking of you" photo gets buried between work groups and forwards.

In India there's one more problem. Phones are often seen or used by family, so a partner's photo popping up on screen can feel exposed.

## The solution

| | |
| --- | --- |
| **Capture from the home screen** | The widget's camera button opens straight into the camera. The goal is under 8 seconds from tap to sent |
| **Built for your closest few** | One partner, or later a small group of close friends. Not a feed, not followers |
| **Private when you want it** | Privacy mode, per chat: photos stay blurred on the widget and frosted in the app until you rub them clear |
| **A conversation of photos** | Reply with a photo from the viewer; replies link to what they answer. Text too, in a photo-first chat |

Primary users: couples aged 22–30 in India, both on iPhone, apart for most of the day. The main competitor, Locket, already shows friends' photos on the home screen. Moment's angle is a closer circle, a faster send, and privacy built in.

## What's built

| Area | What it does |
| --- | --- |
| Sign in | Email one-time code, then a unique username |
| Connect | Exact username search, requests, and invite links as a backup. You can hide from search |
| Camera | Full-screen camera, a one-line caption, and a recipient chip. Photos are resized into three sizes on the phone before upload |
| Chat | Photos and texts in one timeline, live updates, paging, delete for both, and "active 2m ago" |
| Viewer | Unseen photos first, swipe paging, "seen" after a second on screen, and "Reply with a photo" |
| Privacy | Per-chat blur. Scratch to reveal uses an SVG mask on iPhone and a canvas on the web, and the clear photo isn't downloaded until you start rubbing |
| Widget | Small and medium home-screen widgets (Scriptable), with a "new"/"+N" badge, separate tap areas for photo and camera, an offline cache and a revocable key |
| Offline | Saved chats open without a connection; sends wait and retry on their own; one photo never posts twice |
| Groups | Close-friends groups of 3–6 from your connections; the widget shows the latest photo from anyone |
| Replies | Per chat: one at a time, or side by side as a "moment pair" |
| Notifications | Web push on the Home Screen web app: "New moment from @name", never the photo |

## How it works

```mermaid
flowchart LR
    subgraph iPhone
        W[Home-screen widget<br/>Scriptable]
        A[Moment app<br/>Expo Go or Safari]
    end
    subgraph Supabase
        AU[Auth<br/>email code]
        DB[(Postgres<br/>row-level security)]
        ST[(Private photo<br/>storage)]
        RT[Realtime]
        FN[Edge Function<br/>widget-feed]
    end
    V[Vercel<br/>web build]

    V --> A
    W -- tap: viewer or camera --> A
    A --> AU & DB & ST
    RT --> A
    W -- widget key --> FN --> DB & ST
```

- **No custom server.** The app talks to Supabase directly, and database row-level security decides what each person can read or write. A stranger can't read a chat, its photos, or even a photo's exact file path; an automated access test checks this after every database change.
- **The widget has no login.** It carries its own revocable key; only a hash of the key is stored. The key can read one thing, a feed of the latest photos, and with privacy on it only ever returns the blurred image and no caption.
- **Sending is safe to retry.** The app creates each message's id, uploads the three image sizes, and only then saves the row. A retry reuses the id, so nobody sees a broken message and nothing posts twice.
- **One codebase, three surfaces:** Expo Go for development, a Vercel web build for daily use, and later a native App Store build with a WidgetKit widget.

| Layer | Choice |
| --- | --- |
| App | Expo (React Native), TypeScript, Expo Router, NativeWind |
| Data | Supabase: Postgres, Auth, Storage, Realtime, Edge Functions; TanStack Query |
| Widget | Scriptable (JavaScript) for the prototype; WidgetKit later |
| Design | Google Stitch screens, rebuilt in React Native with the same tokens |
| Hosting | Vercel |

## How it was built

The project ran from a PRD to an architecture, an edge-case list and a phased implementation plan, then was built one phase at a time with Claude Code. Each phase was checked on a real iPhone before the next began.

| Document | What it holds |
| --- | --- |
| [Moments_PRD (export).md](<Moments_PRD (export).md>) | Problem, users, positioning, metrics, scope |
| [Architecture.md](Architecture.md) | Data model, access rules, flows, widget design, and the decisions that changed the PRD |
| [Edge_Case.md](Edge_Case.md) | About 200 cases, each tagged with the phase that handles it |
| [Implementation.md](Implementation.md) | Phases 0–7 with checks |
| [moment/](moment/) | The app, database migrations, Edge Function, widget script and tests |

| Phase | Built |
| --- | --- |
| 0 | Project, design system and UI kit from Stitch |
| 1 | Email code sign-in, username |
| 2 | Search, requests, invites, chats list |
| 3 | Camera, send pipeline, chat |
| 4 | Viewer, replies, privacy mode, scratch to reveal |
| 5 | Widget feed and home-screen widget |
| 6 | States, speed, accessibility, web finish, this README |
| 7 | Web notifications, side-by-side replies, close-friends groups |

## Decisions worth noting

- **Privacy moved from P1 to P0.** It's the clearest difference from Locket, so it shipped with the core loop.
- **Privacy is per person, per chat**, and set inside the chat rather than in Settings, so it scales past one connection.
- **The prototype widget runs in Scriptable**, which needs no Mac and no paid developer account. The cost is a pass through Scriptable on each tap, and iOS deciding when the widget refreshes.
- **"Private when you want it"** replaced "private by default": privacy mode is off by default, and turned on per chat.

## What I learned

<!-- Draft: rewrite in your own words. -->
- Writing the edge cases before building made each phase's "done" concrete. Most bugs were cases already on the list.
- Row-level security plus an automated "stranger sees nothing" test gave confidence to skip a custom server entirely.
- Platform limits shape product decisions: iOS widgets only take taps, so scratch-to-reveal moved to the screen a tap opens, and the small widget lost its camera button in the prototype.
- Measuring the north-star step (tap to sent) from day one keeps the speed promise honest.

## Run it

See [moment/README.md](moment/README.md) for setup, checks and deployment. The widget setup guide is in [moment/docs/widget-setup.md](moment/docs/widget-setup.md).
