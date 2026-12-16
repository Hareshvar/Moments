# Moment: Architecture

Version 1.0 · December 13, 2026 · Based on `Moments_PRD (export).md`

Moment is a home-screen photo widget for couples. This document says how to build it. Where it differs from the PRD, this document wins (see section 2).

## 1. Goals of the build

| Goal | Target |
| --- | --- |
| Purpose | Portfolio project, built with Claude Code on Windows |
| Quality bar | No rough edges: every screen has loading, empty and error states |
| Speed | Widget tap to photo sent in under 8 seconds |
| Cost | Free |
| Security | Basic only: people can see only the chats they belong to |

## 2. Decisions that change the PRD

| Topic | Decision |
| --- | --- |
| Widget taps | Two tap areas: the photo opens the viewer, and a round camera button opens the camera. See section 8 for the prototype limits. |
| Widget layout | Small: the latest photo. Medium: latest received on the left, your last sent on the right. |
| App UI | The Stitch designs in `stitch_moment_ios_app_design/` are the visual source for the app and widget. See section 10. |
| Privacy mode | Each person sets it for their own screen, per chat. Off by default. Moves to P0, with scratch to reveal. Set in the chat itself (tap the name at the top), not in Profile, so it stays easy to find with many chats. |
| Blurred photos | Stay blurred on the widget after being revealed. |
| Replies | A Reply button links two photos from P0. In the viewer and chat, each person picks a reply layout per chat, in that chat's settings: **one at a time** (default, P0) or **side by side** (P1). The widget's layout is set by its size, not by this setting. |
| Chats | One-to-one only in P0. Groups are P1. |
| New photo cue | Lilac badge on both widget sizes until the photo is seen: "new" for one unseen photo, "+N" when several are waiting. No timed animation. The small widget's badge is added to the Stitch design. |
| History | Photos stay in the chat. The widget shows only the latest. The sender can delete; deleting also removes the photo's files from storage. |
| Edge-case rules | Pending sends are kept in memory only in P0. Declined requests are silent, with a 24-hour wait before asking the same person again. A clear photo counts as seen after about 1 second on screen. Reply appears only on your partner's photos. Full list in `Edge_Case.md`. |
| Connections | No remove or block in P0; add both before inviting anyone beyond the two of you. |
| Positioning | "Private when you want it", replacing "private by default". |
| Notifications | Web push for the web app. Expo Go cannot receive remote push. |
| Rollout | Discovery and couple testing are not part of the build plan. |

## 3. System overview

```mermaid
flowchart LR
    subgraph iPhone
        W[Scriptable widget]
        A[Moment app<br/>web in Safari, or Expo Go]
    end
    subgraph Supabase
        AU[Auth: email code]
        DB[(Postgres + row security)]
        ST[(Private photo storage)]
        RT[Realtime]
        FN[Edge Function: widget-feed]
    end
    V[Vercel: web build]

    V --> A
    W -- photo: viewer, camera button: camera --> A
    A --> AU
    A --> DB
    A --> ST
    RT --> A
    W -- widget token --> FN
    FN --> DB
    FN --> ST
```

There is no custom server. The app talks to Supabase directly, and row security decides what each user can read or write. The widget goes through one Edge Function because it has no login session.

### 3.1 Where the app runs

| Surface | Used for | Note |
| --- | --- | --- |
| Web app on Vercel | Daily use by you and your partner | Works without your laptop running |
| Expo Go | Development on your iPhone | Needs the dev server on your laptop |
| Scriptable | The home-screen widget | Installed on both iPhones |
| Native app (later) | App Store version | Same Expo code plus a Swift widget |

## 4. Stack

| Layer | Choice |
| --- | --- |
| App | Expo, React Native, TypeScript (strict) |
| Navigation | Expo Router |
| Styling | NativeWind (Tailwind classes), with the Tailwind config copied from the Stitch designs |
| Fonts | Plus Jakarta Sans (interface) and Nunito (captions, wordmark), from `@expo-google-fonts` |
| Icons | `@expo/vector-icons` Material set, matching Stitch's Material Symbols |
| Glass and gradient | `expo-blur`, `expo-linear-gradient` |
| Motion and touch | `react-native-reanimated`, `expo-haptics` |
| Server data | TanStack Query |
| Backend client | `@supabase/supabase-js` |
| Session storage | AsyncStorage on device, browser storage on web |
| Camera | `expo-camera` |
| Image resize | `expo-image-manipulator` |
| Image display | `expo-image` |
| Gestures | `react-native-gesture-handler` |
| Scratch layer | HTML canvas on web, `react-native-svg` mask on device |
| Widget | Scriptable (JavaScript) |
| Backend | Supabase (Auth, Postgres, Storage, Realtime, Edge Functions) |
| Hosting | Vercel |

**SDK version.** SDK 58 is the latest, but Expo Go in the App Store was last confirmed on SDK 57. Before creating the project, open Expo Go on the iPhone, check which SDK it supports, and use that one. Install libraries with `npx expo install` so versions match.

## 5. Project structure

```
moment/
├── app/                        # screens (Expo Router)
│   ├── _layout.tsx             # providers and auth gate
│   ├── (auth)/
│   │   ├── email.tsx
│   │   ├── code.tsx
│   │   └── username.tsx
│   ├── (main)/
│   │   ├── chats.tsx
│   │   ├── search.tsx
│   │   ├── requests.tsx
│   │   ├── chat/[chatId].tsx
│   │   └── settings.tsx        # widget, privacy, reply layout, search visibility
│   ├── view.tsx                # photo viewer (widget photo tap)
│   ├── camera.tsx              # camera (widget camera button)
│   └── invite/[code].tsx
├── src/
│   ├── components/ui/          # UI kit rebuilt from Stitch components
│   ├── components/             # ScratchReveal(.web).tsx and other shared parts
│   ├── features/               # auth, connections, chat, photos, widget
│   ├── lib/                    # supabase client, image pipeline
│   ├── theme/tokens.ts         # Stitch tokens as constants, for code that can't use classes
│   └── types/database.ts       # generated from Supabase
├── widget/moment-widget.js     # Scriptable script
├── supabase/
│   ├── migrations/
│   └── functions/widget-feed/
├── public/                     # web manifest, service worker
├── tailwind.config.js          # copied from the Stitch designs
└── vercel.json
```

Screens stay thin. Data access lives in `src/features/<name>/api.ts`, so screens never call Supabase directly.

## 6. Data model

| Table | Columns | Purpose |
| --- | --- | --- |
| `profiles` | `id` (auth user), `username` (unique, case-insensitive), `display_name`, `avatar_path`, `hide_from_search` default false, `widget_chat_id`, `last_active_at`, `created_at` | One per user. Name, photo and "active 2m ago" are shown in the Stitch chat screens |
| `connection_requests` | `id`, `from_user`, `to_user`, `status` (pending, accepted, declined), `created_at` | One open request per pair |
| `invites` | `code`, `from_user`, `expires_at`, `used_by` | Invite link backup |
| `chats` | `id`, `type` (direct, group), `name`, `direct_key` (unique), `last_activity_at` | `direct_key` stops duplicate chats |
| `chat_members` | `chat_id`, `user_id`, `privacy_mode` default false, `reply_layout` (`single`, `side_by_side`) default `single`, `joined_at` | Privacy and reply layout are per person per chat |
| `messages` | `id`, `chat_id`, `sender_id`, `kind` (photo, text), `body`, `photo_path`, `thumb_path`, `blur_path`, `reply_to`, `send_ms`, `created_at`, `deleted_at` | Photos and texts in one timeline |
| `message_views` | `message_id`, `user_id`, `seen_at` | Drives "New" and "+N" |
| `widget_tokens` | `user_id`, `token_hash`, `created_at`, `revoked_at` | Lets the widget read its feed |
| `push_subscriptions` | `user_id`, `endpoint`, `keys` | P1 web push |

Rules enforced in the database:

- `body` is at most 60 characters for a photo caption and 1,000 for a text. The app counts what people see, so an emoji is one; the database guard allows four code points per character, because one emoji can be several.
- `reply_to` must point to a photo in the same chat.
- A photo row must have all three image paths.
- Index `messages (chat_id, created_at desc)`.

### 6.1 Access rules

| Table | Read | Write |
| --- | --- | --- |
| `profiles` | Yourself, people you share a chat with, and people with a pending request to or from you | Yourself |
| `connection_requests` | Sender and recipient | Sender creates through `send_request`; recipient answers through `respond_to_request` |
| `chats`, `chat_members` | Members | Created only by server functions; you update only your own `privacy_mode` and `reply_layout` |
| `messages` | Members | Members insert as themselves. Sender deletes: the row is marked deleted and its three image files are removed from storage |
| `message_views` | Members | Your own rows |
| `widget_tokens` | Nobody from the app | Server functions only |

Database functions:

| Function | Does |
| --- | --- |
| `is_member(chat_id)` | Used by the row rules, avoids recursive policies |
| `find_user(name)` | Exact match only, skips hidden users. Returns the person and how you relate to them (self, connected, requested, incoming, none) |
| `send_request(name)` | Sends a request by username. A second tap, or a decline less than 24 hours ago, changes nothing; asking someone who already asked you connects you both |
| `respond_to_request(id, accept)` | Accepts and creates the chat and both memberships in one transaction |
| `redeem_invite(code)` | Same result, from an invite link |
| `create_invite()`, `invite_preview(code)` | Makes a 16-character invite code valid for 7 days; shows who sent an invite before you connect |
| `create_widget_token()` | Revokes the old token and returns a new one, once. Only the token's SHA-256 hash is stored |
| `revoke_widget_token()`, `has_widget_token()` | "Reset widget", and whether a widget is set up |
| `delete_message(id)` | Sender only. Marks the message deleted, clears its caption and paths, and returns the three paths so the app removes the files |
| `chat_previews()` | The newest message in each of your chats, for the chats list |
| `touch_last_active()` | Sets your `last_active_at` from the server clock when the app opens or returns to the front |
| `mark_seen(message_ids)` | Marks photos as seen by you. Skips your own photos, texts, deleted photos and chats you're not in |
| `unseen_count(chat_id)`, `unseen_counts()` | Unseen photos from others, for one chat or all of yours. Deleted photos don't count |
| `viewer_photos(for_chat, unseen_only)` | The viewer's photos, newest first, with whether you've seen each one |
| `create_group(name, member_ids)` | Makes a group of you and 2–5 of your connections (3–6 people) in one step |
| `leave_group(chat_id)` | Leaves a group. Your photos stay; the widget moves off it; the last person out removes it. Nobody can remove someone else in P1 |
| `save_push_subscription(...)`, `delete_push_subscription(endpoint)` | Files this browser's push subscription under you, or removes it |

Storage is one private bucket, `photos`, with paths `{chat_id}/{message_id}/{full|thumb|blur}.jpg`. Only chat members can upload or read, checked from the first folder name. Only the sender can delete a message's files.

## 7. Key flows

### 7.1 Sign up and connect

1. Enter email. Supabase sends a 6-digit code.
2. Enter the code, then choose a username.
3. Search the partner's exact username and send a request, or share an invite link.
4. The partner accepts. A direct chat is created and set as both widgets' chat, if they have none.

**Email setup is required.** Supabase's built-in email sends only to your project's team members, at 2 emails per hour. Connect custom SMTP (a Gmail account with an app password is enough), and change the email template to send the code (`{{ .Token }}`) instead of a link.

### 7.2 Capture and send

```mermaid
sequenceDiagram
    participant U as User
    participant A as App
    participant S as Storage
    participant D as Database
    U->>A: Take photo, add a line, send
    A->>A: Make full, thumb and blur images
    A->>S: Upload all three
    A->>D: Insert message row
    D-->>A: Partner's app updates through Realtime
```

| Image | Size | Used by |
| --- | --- | --- |
| `full` | Long edge 1280 px, JPEG 70% (about 150–300 KB) | Viewer and chat |
| `thumb` | Long edge 600 px | Widget |
| `blur` | 24 px wide, scaled up when shown | Widget and scratch layer in privacy mode |

- The row is inserted **after** the uploads, so nobody sees a message with a missing image.
- The app creates the message `id`, so a retry cannot post twice.
- A failed send stays on screen with a Retry button.
- The caption is stored as text and drawn over the photo, not burned into it.
- On web, if the in-page camera fails or permission is refused, fall back to the iPhone's own camera through a file input with `capture`.

### 7.3 View, reveal and reply

The viewer (`/view`) is where a tap on the widget's photo lands. The widget's camera button goes straight to `/camera`.

- It shows unseen photos newest first. With none unseen, it shows the latest photo. With no photos, it shows an empty state.
- A camera button is always visible.
- **Privacy off:** the photo is clear and marked seen when shown.
- **Privacy on:** an unseen photo from someone else has a frosted layer (the `blur` image). Rubbing clears it. At about 50% cleared, it clears fully and is marked seen.
- While a photo is still covered, swipe paging is off and arrow buttons move between photos. This stops rubbing from turning the page.
- **Reply** opens the camera with `reply_to` set.
- In the app, how a reply shows depends on the person's own `reply_layout`:

| | One at a time (default) | Side by side |
| --- | --- | --- |
| Viewer | Reply alone, with a "Replying to" thumbnail | Both photos together, as one moment |
| Chat | Reply as its own item, with a "Replying to" thumbnail | Both photos in one row |

- The widget ignores this setting. The small widget always shows one photo, and the medium widget always shows the pair (section 8.2).

- Privacy rules apply to each photo separately, so a covered reply stays covered beside a clear photo.
- The chat screen shows revealed and sent photos clearly. Unrevealed ones stay blurred and open in the viewer.
- Tapping any photo in the chat opens the viewer at that photo, with the chat's recent photos to swipe through.
- A clear photo from someone else also counts as seen after about a second on screen in the chat, so reading the chat clears the unread dot.
- A reply can't point to a deleted photo. If the original is deleted before the reply is saved, the photo is sent on its own.

## 8. Widget

### 8.1 Feed

`GET /functions/v1/widget-feed` with header `x-widget-token`. The function hashes the token, finds the user, and returns:

```json
{
  "state": "photo",
  "privacy": false,
  "latest": "received",
  "received": {
    "messageId": "…",
    "imageUrl": "signed URL, valid 10 minutes",
    "caption": "miss you",
    "senderName": "Riya",
    "sentAt": "2026-12-13T09:30:00Z",
    "isNew": true
  },
  "newCount": 4,
  "sent": {
    "messageId": "…",
    "imageUrl": "…",
    "caption": null,
    "sentAt": "2026-12-13T09:12:00Z"
  }
}
```

- `state` is `photo` or `empty`.
- `received` is the partner's newest photo and `sent` is yours. Either can be null.
- `latest` says which of the two is newer; the small widget shows that one.
- `newCount` is the number of unseen photos from others. The badge shows "new" for 1 and the total for more, so 4 unseen shows "+4". It caps at "+9".
- When privacy is on, both `imageUrl`s point to the `blur` image and both captions are null, so neither a clear photo nor its words reach the widget.

The function is deployed without JWT checking, because it checks its own token. The token can only read this feed, and making a new one revokes the old one.

### 8.2 Display

Visual design (colours, glass pills, gradient, radii) comes from `stitch_moment_ios_app_design/home_screen_widgets_small_medium/code.html`. Scriptable draws the widget itself, so the HTML is a visual target, not code to reuse.

**Layout**

Sizes in the Stitch file: small 158 × 158, medium 338 × 158, corner radius 24.

| Part | Small (square) | Medium (wide) |
| --- | --- | --- |
| Photo | The latest photo, either way, edge to edge, with a dark scrim at the bottom | Two halves with a 2 pt gap. Left: latest received. Right: your last sent |
| Text | Glass pill bottom-left: "Riya · 2m", or "sent ✓" if it's yours | Each half shows its caption at the bottom in Nunito, one line, over a dark scrim. The right caption is right-aligned |
| Badge | Lilac "new" or "+N" pill, top-right (added to Stitch, same style as medium). N is the total unseen, up to "+9" | Lilac "new" or "+N" pill, top-right of the left photo. Same rule |
| Camera button | Gradient circle, 32 pt, bottom-right (native only, see 8.4) | Gradient circle, 36 pt with a 2 pt ring, centred at the bottom over the gap |
| Arrows | None | 24 pt glass circles: "previous" on the left edge of the left photo, "next" on the right edge of the right photo (native only, see 8.4) |

The camera buttons are drawn at 32 and 36 pt as in Stitch, but their tap area is padded to at least 44 pt.

**States**

| State | Small | Medium |
| --- | --- | --- |
| New photo received | Their photo, "Riya · 2m" pill, lilac badge | Their photo on the left with the lilac badge, yours on the right |
| You just sent | Your photo, "sent ✓" pill | Your new photo on the right; left unchanged |
| Privacy on | Blurred photo under a frosted layer, lock icon, "new moment ♥ tap to reveal" | Each half blurred separately under its own frosted layer, no captions. The lock icon and "new moment ♥ tap to reveal" sit on the left half; the badge stays visible |
| Empty | Soft gradient, gradient camera circle, "no moments yet, send the first one" | The same, across the full width |
| Only one side has a photo | Not applicable | The empty half shows the soft gradient |
| Offline | Last cached widget | Last cached widget |
| Token revoked | "open Moment to set up again" | The same |

The camera button stays visible in every state. In the empty state, the gradient camera circle in the middle is the camera button.

Two places differ from the Stitch file on purpose: the small widget's badge, and the medium widget's privacy state (Stitch draws one panel across the full width).

**Appearance.** Stitch designs all three modes:

| Mode | Look |
| --- | --- |
| Light | White glass pills, light frosted privacy panel, empty gradient from white to peach |
| Dark | Dark glass pills, dark frosted privacy panel, empty gradient from dark surface to coral |
| Tinted | Photos tinted, all text and icons in peach on dark translucent pills, camera button dark with a peach icon |

Scriptable draws light and dark. Tinted mode is applied by iOS, so the Stitch tinted look is the target for the native widget.

### 8.3 Behaviour

| Tap area | Opens |
| --- | --- |
| Photo | `APP_URL/view` |
| Camera button | `APP_URL/camera` |

- `APP_URL` is the Vercel address. A script copied from inside Expo Go uses the Expo Go address instead (`exp://<laptop>:8081/--`), so taps open Expo Go for development and screen recordings; it only works while the dev server runs at that address. Copying from Safari switches it back.
- The camera button's tap area is at least 44 pt, with a gap from the photo edge so it's easy to hit.
- Set `refreshAfterDate` to 5 minutes. iOS may wait longer.
- Download the images in the same run as the feed and show the saved files, because the image addresses expire after 10 minutes.
- Cache the last image and data on the phone, so the widget is never black.
- Support small and medium sizes.
- **Setup:** Settings has a "Copy widget script" button that fills in the token and addresses. The user pastes it into Scriptable and adds the widget.

The Scriptable details here (separate tap areas, refresh, dark mode) come from general knowledge, not checked against its current documentation. `widget/spike.js` tests them on a real iPhone (Implementation 5.1).

**How the script draws.** Scriptable stacks can't overlap, so the photos, scrims, frosted privacy layer, soft gradient and camera circle are drawn into one background image. Pills, badges, captions and the privacy lock are real stacks laid over it, and the same stacks carry the tap areas: on the medium widget, both halves open the viewer and a 44 pt area over the gap opens the camera. Colours for the drawn parts come from `Device.isUsingDarkAppearance()` when the widget refreshes. Nunito isn't available on iOS, so captions use the rounded system font.

**Setup.** `widget/moment-widget.js` is the source. `npm run widget:build` turns it into `src/features/widget/script-template.ts`, which the app fills with the token, the feed address and the Vercel address when you tap "Copy widget script".

### 8.4 Known limits

| Design element | Prototype (Scriptable) | Native (WidgetKit) |
| --- | --- | --- |
| Small widget camera button | Left out: iOS gives a small widget only one tap area, so a tap opens the viewer and its camera button is one more tap | Interactive button that opens the camera |
| Medium widget camera button | Works as its own tap area | Works |
| Arrows | Left out: they can't change the photo without opening an app. The "+N" badge stays, and the viewer shows all new photos | Interactive buttons that step through new photos in place |

- A new photo can take several minutes to appear.
- A tap passes through Scriptable before the app opens, which adds a moment.
- A tap opens Safari, not a web app saved to the Home Screen. The two keep separate logins, so sign in to Safari.
- Widgets cannot show a live camera, animate on a timer, or be swiped.
- Widget photos stay still. The fade-in from the design brief applies only inside the app.

## 9. Notifications (P1)

1. Right after a message is saved, the sender's app calls the `notify` Edge Function with the message id. JWT checking stays on, and the function only acts if the caller sent that message in the last 10 minutes. This replaces a database webhook, so no secret has to live in the database; the trade-off is that a message saved just as the app closes sends no notification.
2. The function sends web push to every other member's browsers. Push is encrypted (RFC 8291) and signed with VAPID (RFC 8292) using Web Crypto only, in `supabase/functions/notify/webpush.ts`.
3. The text is "New moment from @username" (or "New message"), with no photo or caption. One notification per chat replaces the last. Tapping opens `/view` for that chat.
4. Subscriptions live in `push_subscriptions`, one row per browser. Signing out removes this browser's row; a shared browser moves to whoever signed in last; a subscription the push service rejects is deleted.

On iPhone, web push works only after the site is added to the Home Screen and permission is granted from a button tap. Because of the separate login noted above, that saved web app needs its own sign-in. The native app later uses Apple push.

## 10. UI design and quality rules

### 10.1 Design sources

| Source | Use |
| --- | --- |
| `stitch_moment_ios_app_design/` | **Main source.** Look of every screen and the widget, plus the design tokens |
| `stitch_moment_ios_app_design/moment_design_system.md` | Tokens, type scale, motion timings, voice and copy rules |
| `Moment_Design.md` | Layout and copy for screens that have no Stitch design yet |

Where `Moment_Design.md` and Stitch differ, Stitch wins. For example, the app uses Plus Jakarta Sans and Nunito, not SF Pro, and Material icons, not SF Symbols.

### 10.2 Screen map

| Screen | Route | Stitch design | Phase |
| --- | --- | --- | --- |
| Welcome, email, code | `(auth)/welcome`, `email`, `code` | `welcome_sign_in/code.html` (all three panels) | 1 |
| Username | `(auth)/username` | None yet; `Moment_Design.md` 5.2 | 1 |
| Chats list and tab bar | `(main)/chats` | `chats_list/code.html` | 2 |
| Search and requests | `(main)/search`, `requests` | None yet; `Moment_Design.md` 5.3 | 2 |
| Camera and caption | `camera` | `camera_caption/code.html` | 3 |
| Chat | `(main)/chat/[chatId]` | `chat_riya/code.html` | 3 |
| Photo viewer | `view` | None yet; `Moment_Design.md` 5.7 | 4 |
| Settings | `(main)/settings` | None yet; `Moment_Design.md` 5.8 | 4–5 |
| Widget | Scriptable | `home_screen_widgets_small_medium/code.html` | 5 |

Phase numbers refer to `Implementation.md`.

### 10.3 How the Stitch designs are used

- The Stitch files are HTML pages styled with Tailwind. They are rebuilt in React Native, not embedded.
- The `tailwind.config` block in the Stitch files is copied into `tailwind.config.js`, so class names such as `bg-light-background dark:bg-dark-background` and `rounded-photo` carry over through NativeWind.
- Each `data-component-id` (for example `button-primary`, `card-elevated`) becomes one component in `src/components/ui/`.
- Each `data-design-text-token` (for example `headline`, `caption-photo`) becomes a `Text` variant.
- Copy and `aria-label`s are kept word for word.
- Dark mode follows the phone's setting. The Stitch pages' light/dark toggle, the "9:41" status bar, the home indicator and the camera's "Live / After capture" switcher are for previewing only and are not built.
- Stitch's demo links (for example `../chat/Chat.html`) are replaced by Expo Router routes.
- The sample photos in Stitch are placeholders hosted by Google. The app never links to them; the welcome collage and demo use your own photos in `assets/samples/`.
- `moment_design_system.md` mentions a `components/` folder of HTML samples. It isn't in the export, so components are taken from the screens themselves.

### 10.4 Quality rules

- One theme: `tailwind.config.js` for classes and `src/theme/tokens.ts` for code. The photo is the largest thing on every screen.
- Primary actions sit in thumb reach. Touch targets are at least 44 px.
- Every screen handles loading, empty, error and offline.
- TypeScript strict, linting, and database types generated from the schema.
- Automated tests for the parts that break silently: access rules (a stranger reads nothing), widget feed selection, and privacy (the feed never returns a clear image).
- Each milestone is checked on a real iPhone, not only the browser.

## 11. Configuration

| Name | Where | Secret |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | `.env`, Vercel | No |
| `EXPO_PUBLIC_SUPABASE_KEY` (publishable key) | `.env`, Vercel | No |
| `EXPO_PUBLIC_APP_URL` | `.env`, Vercel | No |
| Supabase secret key | Edge Functions only | Yes |
| SMTP password | Supabase dashboard | Yes |
| VAPID private key | Edge Function secrets | Yes |

Keep `.env` out of git. A free Supabase project pauses after about a week without use, so reopen it before a demo.

## 12. Build plan

Each milestone is broken into detailed tasks and checks in `Implementation.md`.

| # | Milestone | Done when |
| --- | --- | --- |
| 0 | Project setup, Stitch tokens and UI kit, Supabase project, first Vercel deploy | The UI kit matches Stitch in Expo Go and on the web |
| 1 | Email code and username | A new user can sign up on an iPhone |
| 2 | Search, requests, invite link, chat list | Two accounts are connected and a third can see nothing |
| 3 | Camera, caption, send, chat with text | A photo sent on one phone appears on the other |
| 4 | Viewer, reply (one at a time), privacy mode, scratch | Both privacy settings work as in 7.3 |
| 5 | Widget feed, script (small and medium, light and dark), settings screen | Both widget sizes show every state in 8.2; on medium, the photo opens the viewer and the camera button opens the camera |
| 6 | Polish: states, speed, install guide, demo recording | Tap to sent is under 8 seconds |
| 7 | P1: web push, side-by-side reply layout and its setting, groups | Each works on a real iPhone |

**Needed before milestone 0:** Node.js on the laptop; accounts for Supabase, Vercel and Expo; a Gmail app password; Expo Go and Scriptable on the iPhone.

## 13. Later: native app

| Part | Change |
| --- | --- |
| Widget | Swift WidgetKit target fed by the same `widget-feed`, adding the small widget's camera button and the medium widget's arrows as interactive buttons. The feed then also returns the list of new photos for the arrows |
| Camera | Lock-screen capture |
| Push | Apple push notifications |
| Build | EAS Build and TestFlight, with the $99 yearly developer account |

The data model and feed stay the same, so only the widget, push and capture entry points are new.

## 14. Left open

- Gallery upload is P2. Locket users complain about its absence, so consider moving it up.
- In a group, does the widget show the latest photo from anyone? Assumed yes.
- Groups (decided in Phase 7): anyone can leave; nobody can remove someone else. Revisit if groups grow past close friends.
- Failed sends are not kept after the app closes. Revisit if it happens during a week of real use.
- The product name is "Moment"; the PRD file says "Moments". This document uses "Moment".
- Four screens have no Stitch design yet: username, search and requests, photo viewer, and settings. Generating them in Stitch before their phase keeps the look consistent.
- The `chat_riya` design shows a reply as a side-by-side pair, but the default reply layout is one at a time. The one-at-a-time chat is built from the same cards until a Stitch version exists.
