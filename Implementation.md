# Moment: Implementation Plan

Version 1.0 · December 13, 2026 · Based on `Architecture.md` (how it's built) and `Moments_PRD (export).md` (what and why)

This plan turns the architecture into phases you can build one at a time with Claude Code. Each phase lists what to build, which design to follow, and the checks that must pass before the next phase starts.

**Source of truth, in order:**

1. `Architecture.md`: data model, rules, flows, widget behaviour
2. `stitch_moment_ios_app_design/`: how every screen looks
3. `Moment_Design.md`: copy and layout for screens Stitch doesn't cover yet
4. `Moments_PRD (export).md`: product intent

## Contents

- [How to work through this plan](#how-to-work-through-this-plan)
- [Before Phase 0](#before-phase-0)
- [Phase overview](#phase-overview)
- [Phase 0: Project setup and design system](#phase-0-project-setup-and-design-system)
- [Phase 1: Sign in and username](#phase-1-sign-in-and-username)
- [Phase 2: Connections and chats list](#phase-2-connections-and-chats-list)
- [Phase 3: Camera, send and chat](#phase-3-camera-send-and-chat)
- [Phase 4: Viewer, reply, privacy and scratch](#phase-4-viewer-reply-privacy-and-scratch)
- [Phase 5: Home-screen widget](#phase-5-home-screen-widget)
- [Phase 6: Polish and portfolio](#phase-6-polish-and-portfolio)
- [Phase 7: P1 features](#phase-7-p1-features)
- [Testing](#testing)
- [Build risks and fallbacks](#build-risks-and-fallbacks)

## How to work through this plan

- **One phase at a time.** Start a phase only when every check in the previous one passes on a real iPhone.
- **Start each Claude Code session with context.** Point it at this file, the phase number, and `Architecture.md`. For a screen, also point it at the Stitch `code.html` named in the phase.
- **Stitch HTML is a visual reference, not code to paste.** Rebuild each screen in React Native, keeping the same Tailwind class names where NativeWind supports them, the same copy and the same `aria-label`s.
- **Database changes go in migrations** under `supabase/migrations/`, never as hand edits in the dashboard.
- **Commit at the end of each phase** with the phase name, so you can always go back.
- **Light and dark.** Every screen is checked in both before a phase is done.
- **Edge cases.** Every case in `Edge_Case.md` tagged with the phase must behave as described before the phase is done.

## Before Phase 0

| Item | Why |
| --- | --- |
| Node.js LTS on the laptop | Expo and Supabase CLI |
| Git | Commit per phase |
| Supabase, Vercel and Expo accounts | Backend, web hosting, Expo tools |
| Gmail account with an app password | Login codes reach your partner (Architecture 7.1) |
| Expo Go and Scriptable on both iPhones | Development and widget |
| **Expo SDK number** | Open Expo Go on the iPhone and note which SDK it supports. The project must use that SDK |

## Phase overview

| Phase | Builds | Stitch screens used | Main check |
| --- | --- | --- | --- |
| 0 | Project, design system, Supabase, Vercel | Tokens from all; components from all | Component gallery matches Stitch in light and dark |
| 1 | Email code, username, auth gate | `welcome_sign_in` | Partner signs up on their iPhone |
| 2 | Search, requests, invites, chats list, tab bar | `chats_list` | Two accounts connect; a third sees nothing |
| 3 | Camera, caption, send, chat with text | `camera_caption`, `chat_riya` | A photo on one phone appears on the other |
| 4 | Viewer, reply, privacy, scratch, settings | none yet | Both privacy settings behave as in Architecture 7.3 |
| 5 | Widget feed, Scriptable script, widget settings | `home_screen_widgets_small_medium` | Both widget sizes show every state |
| 6 | States, speed, accessibility, guide, demo | All | Tap to sent under 8 seconds |
| 7 | Web push, side by side, groups | `chat_riya` (pair) | Each works on a real iPhone |

---

## Phase 0: Project setup and design system

**Goal:** an empty app that already looks like Moment, running in Expo Go and on the web.

### 0.1 Create the project

1. `git init` in the project folder. Add `.gitignore` with `node_modules`, `.env*`, `.expo`, `dist`.
2. Create the app in `moment/` with Expo's default template for the SDK noted above (TypeScript, Expo Router).
3. Turn on TypeScript `strict`. Add ESLint and Prettier.
4. Delete the template's sample screens.
5. Install libraries with `npx expo install`, so versions match the SDK:

| Purpose | Packages |
| --- | --- |
| Styling | `nativewind`, `tailwindcss` |
| Fonts | `expo-font`, `@expo-google-fonts/plus-jakarta-sans`, `@expo-google-fonts/nunito` |
| Icons | `@expo/vector-icons` (Material set, matching Stitch's Material Symbols) |
| Glass and gradient | `expo-blur`, `expo-linear-gradient` |
| Motion and touch | `react-native-reanimated`, `react-native-gesture-handler`, `expo-haptics` |
| Layout | `react-native-safe-area-context` |
| Data | `@supabase/supabase-js`, `@tanstack/react-query`, `@react-native-async-storage/async-storage` |
| Media | `expo-camera`, `expo-image`, `expo-image-manipulator`, `react-native-svg` |
| Utilities | `expo-crypto` (ids), `expo-clipboard` |

**Check NativeWind first.** Confirm the NativeWind version supports the chosen SDK and runs in Expo Go. If it doesn't, use `StyleSheet` with the same tokens from `src/theme/tokens.ts` (see Build risks).

### 0.2 Design tokens

1. Copy the `tailwind.config` block from any Stitch `code.html` into `moment/tailwind.config.js`. It holds the colours, radii, spacing and type scale. Keep the names (`light-background`, `dark-accent`, `rounded-photo`, `text-headline` and so on) so Stitch classes carry over.
2. Set `darkMode` to follow the system setting.
3. Create `src/theme/tokens.ts` with the same values as plain constants. Code that can't use classes (gradients, canvas, the widget script) reads from here.
4. Load Plus Jakarta Sans (400–700) and Nunito (600–800). Keep the splash screen up until fonts load.

The token values are listed in `stitch_moment_ios_app_design/moment_design_system.md`.

### 0.3 UI kit

Build these in `src/components/ui/`, matching the `data-component-id` markers in the Stitch HTML:

| Component | Stitch id | Notes |
| --- | --- | --- |
| `Button` | `button-primary`, `button-icon`, `button-with-icon` | Primary is the coral-to-peach gradient pill. Pressed state scales to 0.97 in 150 ms |
| `Card` | `card-elevated`, `card-interactive` | Glass: surface at 70% with blur |
| `Input` | `input-field-text`, `input-field-icon` | Pill shape, 44 pt high minimum |
| `Avatar` | `avatar-image` | Round, falls back to initials |
| `Text` | `typography-*` and `data-design-text-token` | One component with a `variant` prop: `display-brand`, `large-title`, `title-2`, `headline`, `body`, `footnote`, `caption-photo`, `label-sm` |
| `GlassPill` | Pills on photos ("Riya · 2m") | Blur plus surface fill, for text over photos |
| `Badge` | Lilac "+N" and unread dot | Unread dot always pairs with bold text |
| `Screen` | Page wrapper | Safe areas, 16 pt margins, max width 440 on web |
| `StateView` | Loading, empty, error | Used by every screen in later phases |

Add a dev-only route, `app/dev/kit.tsx`, showing every component in light and dark. Use it to compare against the Stitch screens.

### 0.4 Supabase

1. Create the project. Note the URL and publishable key.
2. Add the Supabase CLI to the project with `npx supabase init`, then link it to the project.
3. Create `.env` with the values in Architecture 11.
4. Create `src/lib/supabase.ts`: the client with AsyncStorage on device and browser storage on web, and session refresh turned on.

### 0.5 Web deploy

1. Add `vercel.json` with a rewrite of every path to `index.html`, so `/view` and `/camera` load on refresh.
2. Build with `npx expo export --platform web` and deploy to Vercel. Add the same environment variables in Vercel.
3. Set `EXPO_PUBLIC_APP_URL` to the Vercel address.

### Phase 0 checks

- [ ] App opens in Expo Go on the iPhone and at the Vercel address
- [ ] `/dev/kit` matches Stitch colours, fonts and radii in light and dark
- [ ] Changing the iPhone to dark mode switches the app
- [ ] `npm run lint` and `npx tsc --noEmit` pass

---

## Phase 1: Sign in and username

**Goal:** a new person can sign up with an email code and choose a username.

### 1.1 Database

Migration `0001_profiles.sql`:

- Enable the `citext` extension.
- Table `profiles` as in Architecture 6, with `username citext unique`.
- Username rule: 3–20 characters, lowercase letters, numbers, `_` and `.`, starting with a letter.
- Row rules: read your own profile (wider rules come in Phase 2); insert and update only your own row.
- Function `username_available(name)`: returns true or false without exposing who owns a name.

### 1.2 Email setup

1. Supabase dashboard → Auth → SMTP: connect the Gmail account using the app password.
2. Edit the email template so the email shows `{{ .Token }}`, the 6-digit code, instead of a link. Use Moment's tone: "your Moment code is 123456".
3. Raise the email rate limit to a sensible number for two people (for example 30 an hour).

### 1.3 Screens

| Route | Design | Behaviour |
| --- | --- | --- |
| `(auth)/welcome` | `welcome_sign_in` (`#step-welcome`) | Blurred photo collage behind, two tilted photo cards, gradient camera tile, "Moment" in Nunito, tagline "share the moment you're in, with the people you love", "Get started" |
| `(auth)/email` | `welcome_sign_in` (`#step-email`) | Glass back button, "Sign in", "we'll send a 6-digit code to your inbox", email field with mail icon, "Send code". Checks the format and shows a spinner on the button |
| `(auth)/code` | `welcome_sign_in` (`#step-code`) | "Check your email", "enter the 6-digit code sent to {email}", 6 glass boxes that accept pasting, "Verify & continue". Also checks automatically once all 6 are entered. Add a "Resend code" link that waits 60 seconds (not in Stitch) |
| `(auth)/username` | No Stitch screen. Follow `Moment_Design.md` 5.2 | "@" prefix, live check 400 ms after typing stops, "@name is available ✓" in green, "Continue" |

The Stitch file holds all three sign-in panels in one page. Split them into the three routes above.

### 1.4 Auth gate

In `app/_layout.tsx`:

| State | Goes to |
| --- | --- |
| No session | `(auth)/welcome` |
| Session, no profile | `(auth)/username` |
| Session and profile | `(main)/chats` |

If someone opens `/view` or `/camera` from the widget while signed out, remember that path and go there after sign in.

### 1.5 Errors to handle

Wrong code, expired code, too many requests, no connection, username taken between check and save.

### Phase 1 checks

- [ ] You and your partner each sign up on your own iPhones
- [ ] Closing and reopening the app keeps you signed in, in Expo Go and Safari
- [ ] A wrong code shows a clear message and lets you retry
- [ ] Two people can't take the same username, even with different capital letters

---

## Phase 2: Connections and chats list

**Goal:** you and your partner connect, and a chat appears for both.

### 2.1 Database

Migration `0002_connections.sql`, following Architecture 6 and 6.1:

- Tables `connection_requests`, `invites`, `chats`, `chat_members` (with `privacy_mode` and `reply_layout` columns now, so Phase 4 needs no table change).
- Function `is_member(chat_id)` with `security definer`, used by the row rules.
- Functions `find_user`, `respond_to_request`, `redeem_invite`.
- `respond_to_request` and `redeem_invite` build `direct_key` from the two user ids in sorted order, so the same pair never gets two chats. They also set `widget_chat_id` for each person who doesn't have one.
- Widen the `profiles` read rule as in Architecture 6.1.
- Turn on Realtime for `connection_requests` and `chats`.

Then generate types: `npx supabase gen types typescript` into `src/types/database.ts`.

### 2.2 Screens

| Route | Design | Behaviour |
| --- | --- | --- |
| `(main)/_layout` | Tab bar from `chats_list` | Floating glass tab bar with rounded corners: Chats (filled icon in `primary` when active), a raised 56 pt gradient camera circle in the centre, Profile |
| `(main)/chats` | `chats_list` | "Chats" large title with a glass "+" button. Each row is a glass card (76 pt high): 52 pt avatar (two stacked avatars for groups), name, time, 24 pt photo thumbnail with caption. Unread: bold name and time, full-colour text, lilac dot. Read: regular weight, muted text. Footer "nothing new yet... go make one". Empty state: "no chats yet, find your person" with a button to search |
| `(main)/search` | No Stitch screen. Follow `Moment_Design.md` 5.3 | Exact username search. "Add" changes to "Requested". Shows "search a username to connect" when empty |
| `(main)/requests` | Same as search; Requests section | "Accept" gradient pill, "Decline" plain text |
| `invite/[code]` | Simple card using the UI kit | Shows who invited you; "Connect" redeems the code |

Search also has a "Share invite link" button that creates an invite and opens the share sheet (web: copies the link).

The `chats_list` design shows a group ("Roomies") and a "+" button to create a group. Groups are Phase 7, so hide the "+" button until then.

### 2.3 Data access

`src/features/connections/api.ts` and `src/features/chats/api.ts` hold every query. Screens use TanStack Query hooks from these files. Realtime events invalidate the matching queries.

### Phase 2 checks

- [ ] Searching your partner's exact username finds them; a hidden username isn't found
- [ ] Request, accept: a chat appears for both, without a manual refresh
- [ ] An invite link opened in Safari connects the two accounts
- [ ] A third test account can't read the chat, its members or the other two profiles (automated test, see Testing)
- [ ] Chats list matches `chats_list` in light and dark

---

## Phase 3: Camera, send and chat

**Goal:** a photo taken on one phone appears in the chat on the other.

### 3.1 Database and storage

Migration `0003_messages.sql`:

- Table `messages` with the rules in Architecture 6 (caption 60 characters, text 1,000, `reply_to` in the same chat, all three image paths for a photo).
- Index on `(chat_id, created_at desc)`.
- Trigger: a new message updates `chats.last_activity_at`.
- Private bucket `photos`, with upload and read rules that check `is_member()` against the first folder of the path, and a delete rule that allows only the message's sender.
- Turn on Realtime for `messages`.

### 3.2 Image pipeline

`src/lib/images.ts` takes the captured photo and returns three JPEGs, sized as in Architecture 7.2: `full`, `thumb` and `blur`. It runs on device and on web.

### 3.3 Camera

Route `camera`, design `camera_caption`:

| Step | Behaviour |
| --- | --- |
| Open | Always dark. Full-screen live camera with dark fades at top and bottom. Top: close (left) and flash (right) on 44 pt glass circles. Bottom: 80 pt shutter with gradient ring (centre), flip camera (right) |
| Permission refused | Friendly message with a button to open Settings (device) or retry (web) |
| Web fallback | If the live camera fails, a button opens the iPhone camera through a file input with `capture` |
| After capture | Photo full screen, centred caption in white Nunito with a soft shadow, hint "tap to edit caption" (60 characters, live count near the limit). Bottom: recipient chip with avatar, "to Riya ♥" and a down arrow (opens a list of chats), and a "Send" gradient pill with an up arrow |
| Send | Shutter pulse, then a glass "sent ✓" toast with a green check at the top, then back to where the camera was opened from |
| Query parameters | `chatId` (defaults to the widget chat), `replyTo` (used in Phase 4) |

### 3.4 Send flow

`src/features/photos/send.ts`, following Architecture 7.2:

1. Create the message id with `expo-crypto`.
2. Show the photo in the chat straight away with a "sending" state.
3. Make the three images and upload them to `{chat_id}/{message_id}/`.
4. Insert the message row with `send_ms` (time from camera open to insert).
5. On failure, keep the photo in the chat with "Retry". Retrying reuses the same id.

### 3.5 Chat screen

Route `(main)/chat/[chatId]`, design `chat_riya`:

- Glass header: back button, 40 pt avatar, name, and "active 2m ago" from `profiles.last_active_at` (updated when the app opens).
- Photo cards 80% wide (90% on iPhone SE), 4:5, rounded 20. Caption in Nunito and time sit on a dark scrim at the bottom of the photo. Your photos align right, theirs left.
- Text bubbles, 78% wide at most, rounded 24: theirs are glass on the left, yours are `surface-container` on the right.
- Bottom bar over a fade: pill "message..." field and a 44 pt gradient camera button labelled "Send a moment".
- Loads 30 messages at a time and loads older ones on scroll.
- New messages arrive through Realtime with the fade and scale-in from the design system.
- Long-press your own message to delete it. It shows "moment deleted" for both people, and a photo's three files are removed from storage.
- Photo URLs are signed in batches and cached slightly shorter than they last.

The `chat_riya` design shows a reply as a side-by-side "moment pair". That's the Phase 7 layout. In this phase, show every photo as its own card.

### Phase 3 checks

- [ ] A photo sent from your iPhone appears in your partner's chat within 2 seconds, in Expo Go and Safari
- [ ] A text message works both ways
- [ ] Turning on Airplane Mode during sending shows "Retry", and retrying posts once
- [ ] A deleted photo disappears for both
- [ ] A third account can't download a photo even with its exact path (automated test)
- [ ] Camera and chat match Stitch in light and dark

---

## Phase 4: Viewer, reply, privacy and scratch

**Goal:** a widget tap's destination works, with replies and privacy mode.

### 4.1 Database

Migration `0004_views.sql`:

- Table `message_views` with its rules.
- Function `mark_seen(message_ids)`, which ignores your own messages.
- Function `unseen_count(chat_id)` for badges.

### 4.2 Viewer

Route `view`. There's no Stitch screen yet, so follow `Moment_Design.md` 5.7 with the UI kit.

| Part | Behaviour |
| --- | --- |
| Which photos | Unseen photos newest first; with none, the latest photo; with no photos, the empty state "nothing new yet... go make one" |
| Layout | Full-screen photo, sender and time on a glass pill at the top, page dots at the bottom |
| Actions | "Reply with a photo" gradient pill, and a camera button that's always visible |
| Paging | Swipe left and right. While a photo is covered, swiping is off and arrow buttons appear |
| Seen | A clear photo is marked seen when shown; a covered one when revealed |

### 4.3 Scratch to reveal

`src/components/ScratchReveal.tsx` (device) and `ScratchReveal.web.tsx` (web):

| | Device | Web |
| --- | --- | --- |
| Cover | `blur` image stretched over the photo, with "scratch to reveal" and a finger icon | Same |
| Clearing | Finger path drawn into an SVG mask | Canvas with the finger path erased |
| Progress | The photo is split into a 20 × 20 grid; touched cells are counted | Same |
| At 50% | The cover fades out over 300 ms and the photo is marked seen | Same |
| Feel | Light haptic about every 120 ms while rubbing | No haptic |
| Reduce Motion | Simple fade | Same |

The clear photo loads only once revealing starts, so a covered photo isn't sitting on screen behind a thin layer.

### 4.4 Reply

- "Reply with a photo" opens `camera?replyTo=<id>`. The camera shows a small "Replying to" thumbnail.
- In the chat and viewer, a reply shows its "Replying to" thumbnail. Tapping it scrolls to the original.

### 4.5 Settings, first part

Route `(main)/settings`, reached from the Profile tab. No Stitch screen yet, so follow `Moment_Design.md` 5.8 as an iOS grouped list:

- Profile: avatar and @username
- Privacy: hide me from search. Privacy mode for a chat is set in that chat: tap the name at the top (changed in Phase 5, so it scales to many chats)
- Reply layout: shown but locked to "one at a time" until Phase 7
- Account: sign out

### 4.6 Privacy in the chat

With privacy on, photos from your partner that you haven't revealed show as the frosted card in `chat_riya` (`#scratch-card`): gesture icon in a circle, "scratch to reveal", "private moment · 2m ago". Tapping one opens it in the viewer. Once revealed, the card shows the photo with its caption, as in the Stitch demo.

### Phase 4 checks

- [ ] Privacy off: photos show clearly and are marked seen
- [ ] Privacy on: a new photo is covered; rubbing about half clears it; it stays clear afterwards in the chat
- [ ] Rubbing never turns the page
- [ ] A reply links to its original in the chat and viewer
- [ ] Each person's privacy setting affects only their own screen
- [ ] Scratching is smooth on iPhone in both Expo Go and Safari

---

## Phase 5: Home-screen widget

**Goal:** both home screens show Moment, and its two tap areas work.

### 5.1 Spike first (half a day)

Before building the full widget, write a tiny Scriptable test that checks the assumptions in Architecture 8.3 and 8.4:

| Check | If it fails |
| --- | --- |
| A medium widget can have two separate tap areas with different addresses | Medium widget uses one tap area that opens the viewer |
| Small widget tap opens a Safari address | Use the Scriptable app address scheme to open Safari |
| Dark mode colours switch | Read the phone's appearance in the script and pick colours |
| A 600 px image shows without going blank | Use a smaller thumb size |
| Refresh about every 5 minutes | Note the real interval in the guide |

Update Architecture 8 with what you learn.

### 5.2 Database and function

Migration `0005_widget.sql`: table `widget_tokens` and function `create_widget_token()` as in Architecture 6.

Edge Function `supabase/functions/widget-feed/`:

| File | Does |
| --- | --- |
| `index.ts` | Reads `x-widget-token`, hashes it with SHA-256, finds the user, loads data, returns JSON |
| `select.ts` | Pure function that builds the response from rows: `latest`, `received`, `sent`, `newCount`, privacy rules |
| `select.test.ts` | Tests for every state in Architecture 8.2, that privacy never returns a `full` or `thumb` path, and that `newCount` counts only others' unseen photos |

- The response matches Architecture 8.1 exactly.
- Signed URLs last 10 minutes; with privacy on they point to `blur`.
- Bad or revoked token: `401` with `{ "state": "revoked" }`.
- Deploy with JWT checking turned off for this function only.

### 5.3 Scriptable script

`widget/moment-widget.js`, built to match `home_screen_widgets_small_medium/code.html`:

| Part | Detail |
| --- | --- |
| Config block at the top | `TOKEN`, `FEED_URL`, `APP_URL`, filled in by the app |
| Fetch | 8-second timeout; on failure, use the cache |
| Cache | Images downloaded in the same run as the feed; last JSON and images saved on the phone, so the widget is never black |
| Badge | "new" for 1 unseen, the total for more ("+4"), capped at "+9" |
| Small layout | Architecture 8.2: photo, bottom scrim, "Riya · 2m" or "sent ✓" pill, lilac "new" or "+N" badge top-right; whole widget opens `APP_URL/view` |
| Medium layout | Two halves with a 2 pt gap, one-line Nunito captions, lilac "new" or "+N" top-right of the left half, centred 36 pt camera button with its own address `APP_URL/camera` |
| States | New, sent, privacy (each half blurred separately, lock icon and label on the left half, camera button visible), empty (gradient with camera circle), one side empty, offline, revoked |
| Colours | From `src/theme/tokens.ts`, light and dark |
| Gradient | Coral to peach on the camera button and the empty state |
| Times | "2m", "1h", "Yesterday" |
| Refresh | Ask for 5 minutes |

Scriptable can't blur, so the privacy state uses the `blur` image from the feed.

### 5.4 Settings, widget part

Add a "Widget" section to settings:

- Choose which chat the widget shows.
- "Copy widget script": creates a token, fills it into the script, copies it, and shows "copied ✓".
- "How to add the widget": short steps with screenshots (`docs/widget-setup.md`).
- "Reset widget": revokes the old token.

### Phase 5 checks

- [ ] Small and medium widgets show every state in Architecture 8.2 on your iPhone
- [ ] Medium: photo opens the viewer, camera button opens the camera
- [ ] Small: tap opens the viewer
- [ ] Privacy on: no clear photo or caption ever appears on the widget (automated test plus a check by eye)
- [ ] Airplane Mode: the widget keeps the last photo
- [ ] "Reset widget" makes the old script show "open Moment to set up again"
- [ ] Side by side with the Stitch widget page, in light and dark (tinted is checked for the native widget later). The small widget's badge and the medium widget's privacy halves differ from Stitch on purpose (Architecture 8.2)

---

## Phase 6: Polish and portfolio

**Goal:** it feels finished and is ready to show.

### 6.1 States audit

Go through every screen and fill in this table. Each cell must be designed, not a blank or a raw error.

| Screen | Loading | Empty | Error | Offline |
| --- | --- | --- | --- | --- |
| Sign in, code, username | Spinner in the button; live "checking…" for usernames | n/a | Wrong or expired code, too many tries, name taken: a clear line under the field | "you're offline" under the field; the button stays to retry |
| Chats list | Spinner | "no chats yet, find your person" with a search button | "something went wrong", or "Moment is waking up" when Supabase is paused, with Try again | Saved chats show under the offline banner; with none saved, "can't reach Moment" |
| Search and requests | "searching…"; spinner for requests | "search a username to connect"; "no requests right now" | Inline message with retry | Inline "you're offline" |
| Chat | Spinner; older pages show a spinner at the top | "no moments yet, send the first one" with the camera | Error, or "waking up", with Try again | Saved messages under the banner; sends wait as "waiting for connection" and go when back; delete says "can't delete while offline" |
| Camera | The camera opens at once; the recipient chip says "loading…" until the chats arrive | n/a ("connect with your person first" when there are no chats) | Permission refused, camera didn't start, photo unusable: a friendly screen or notice | Uses saved chats; the photo waits in the chat until back online |
| Viewer | Spinner | "nothing new yet... go make one"; "connect with your person first" | Error, or "waking up", with Try again | "can't reach Moment" with Try again |
| Settings | Rows show "loading..." | n/a ("connect with someone to use the widget") | Footnote under the section: "couldn't save that. try again" | Footnote: "you're offline. try again in a moment" |

All of these are in place as of Phase 6. The offline banner and "waking up" cover every screen.

### 6.2 Speed

Target: widget tap to photo sent in under 8 seconds (Architecture 1).

- Log `send_ms` and look at the median from a week of use.
- Make the thumb and blur images while the user types the caption.
- Open the camera before fonts and other data finish loading.
- Keep the web bundle small: load the scratch canvas and viewer only when needed.

### 6.3 Accessibility

- Every icon button has the label from the Stitch `aria-label` ("Open camera", "Capture moment", "Next photo").
- Text scales with the iPhone text size setting and nothing is cut off at the largest size.
- Reduce Motion swaps springs for fades.
- Text over photos always sits on a glass pill or scrim.

### 6.4 Web finish

- Web manifest, app icon, theme colour and splash, so "Add to Home Screen" looks right.
- On wide screens, the app stays centred at phone width. The iPad and desktop split view from `Moment_Design.md` 7 is optional.

### 6.5 Portfolio material

- `README.md`: problem, solution, screenshots, architecture diagram, what you learned.
- `docs/widget-setup.md`: the setup guide for your partner.
- Demo video: widget shows a new photo → tap → scratch → reply → partner's widget updates.

### Phase 6 checks

- [ ] Every cell in the states table is done
- [ ] Median tap to sent under 8 seconds
- [ ] VoiceOver can complete send and reply
- [ ] A week of daily use with your partner without a blocking bug

---

## Phase 7: P1 features

Each part is independent and can be built in any order.

### 7a. Web notifications

Following Architecture 9:

1. Create VAPID keys; store the private key as an Edge Function secret.
2. Add a service worker in `public/` that shows the push.
3. Settings → Notifications: a button that asks permission, saves the subscription in `push_subscriptions`, and explains that the app must be added to the Home Screen first.
4. Edge Function `notify`, called by the sender's app right after a message is saved (see Architecture 9 for why not a webhook), sends "New moment from @username" to the other members, never the photo or caption.
5. Tapping the notification opens `/view`.

Check: with the web app on the Home Screen, a new photo shows a notification within seconds.

### 7b. Side-by-side reply layout

1. Unlock the reply layout setting, per chat, in the chat's settings sheet.
2. Chat: when the setting is "side by side", a reply and its original show as one "moment pair", as in `chat_riya`.
3. Viewer: shows the pair together.
4. Privacy still applies to each photo on its own.

Check: switching the setting changes only your own chat and viewer, never your partner's.

### 7c. Close-friends groups

1. The "+" button on the chats list (from `chats_list`) opens "New group": a name and a list of your connections to pick from (3–6 people).
2. Function `create_group(name, member_ids)` creates the chat and memberships in one step.
3. The camera's "to" chip lets you pick the chat.
4. Group rows show stacked avatars, as in `chats_list`.
5. The widget feed's `received` becomes the latest photo from anyone else in the group.

Check: a photo in a group of three appears for the other two, and a non-member can't see it.

---

## Testing

| What | How | When |
| --- | --- | --- |
| Access rules | A script creates three test users with the secret key, then checks the stranger can read and download nothing. Deletes the users afterwards | Phases 2–5, after every migration |
| Widget feed selection and privacy | `deno test` on `select.ts` | Phase 5, after every feed change |
| Send retry | Unit test: a retry with the same id doesn't create a second row | Phase 3 |
| Types and lint | `npx tsc --noEmit`, `npm run lint` | Every commit |
| Real devices | Both iPhones, Expo Go and Safari, light and dark | End of every phase |

## Build risks and fallbacks

| Risk | Sign | Fallback |
| --- | --- | --- |
| Expo Go doesn't support the latest SDK | "Project is incompatible" in Expo Go | Use the SDK Expo Go supports (Before Phase 0) |
| NativeWind doesn't support the SDK | Styles missing or build errors | `StyleSheet` with `src/theme/tokens.ts`; keep the Stitch values |
| Scratching is slow on web | Lag while rubbing | Lower canvas resolution; check progress every 100 ms instead of every move |
| Scriptable can't do two tap areas | Spike in 5.1 fails | One tap area to the viewer; its camera button is one more tap |
| Gmail stops sending codes | Codes don't arrive | Switch SMTP to a free transactional email service |
| Free Supabase project pauses | App can't load after a quiet week | Open the dashboard and restore it before demos |
| Stitch screen missing | No design for a screen | Build from `Moment_Design.md` with the UI kit, or generate the screen in Stitch first |
