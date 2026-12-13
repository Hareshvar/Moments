# Moment: Design Brief for Google Stitch

This file is the design brief for Moment's app and home-screen widget. Paste the **Global style prompt** into Stitch first. Then paste one **screen prompt** at a time, so every screen follows the same style.

---

## 1. Product in one line

Moment is a home-screen photo widget for couples and small groups of close friends. You tap the widget, take a photo, add a line of text, and it appears on the other person's widget in seconds. Inside the app, each connection or group has a chat where shared photos collect and people can also send text.

**Tech stack (so designs stay buildable):**
- **Frontend:** React Native with Expo (TypeScript), using Expo Router for screens and navigation. The same code runs on iPhone and as a website.
- **Backend:** Supabase (login, database, photo storage).
- **Widget:** Scriptable for the prototype, then a native Swift / SwiftUI widget (WidgetKit) in the final app.

Designs should only use things React Native can build: standard lists, cards, blur and glass effects, gradients, gestures and spring animations. Avoid effects that only work on websites, such as hover states or heavy scroll-based web animations.

---

## 2. Design direction

**Base system: Apple Human Interface Guidelines (HIG).**
The app should feel native to iPhone: Apple-style navigation, typography, spacing, controls and gestures. Someone who uses iPhone daily should know how to use it without thinking.

**Personality layer: Gen Z, aesthetic, warm.**
HIG sets the structure. The personality comes from colour, photos, soft glass surfaces, rounded shapes, playful micro-copy and smooth motion. The photos are the hero. The interface stays out of their way.

**Mood words:** intimate, soft, glowy, playful, calm, private.
**Not:** corporate, busy, neon-gamer, cluttered, Instagram-feed.

**Motion references:** browse MotionSites (motion website inspiration gallery) for ideas on smooth transitions, soft parallax, spring animations and glass or blur effects. Use them as references for feel only, and keep motion subtle on a phone.

---

## 3. Global style prompt (paste first in Stitch)

```
Design a mobile app called "Moment" for iPhone, following Apple's Human Interface Guidelines (iOS 18 style): SF Pro font, large titles, standard navigation bar, bottom tab bar, SF Symbols icons, 44pt minimum tap targets, safe areas respected, light and dark mode.

Audience is Gen Z couples and close friends (18–28). Make it aesthetic, warm and a little playful while still feeling native to iPhone. Photos are the hero; UI stays minimal.

Visual style:
- Soft glassmorphism: frosted translucent cards and bars over photos (Apple "materials" style)
- Large rounded corners (20–28pt on cards, full pill shape on buttons)
- Warm sunset gradient as the brand accent (coral to peach), with a soft lilac secondary accent
- Generous white space, no heavy borders, no harsh shadows
- Playful but short micro-copy (e.g. "send a moment", "nothing new yet... go make one")

Design both light and dark mode. Make the layout responsive from iPhone SE (375pt wide) to iPhone Pro Max (440pt wide), and also show how it adapts on iPad and a desktop web browser.
```

---

## 4. Design tokens

### Colours

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| Brand gradient | #FF6B6B → #FFB38A | #FF6B6B → #FFB38A | Main buttons, camera shutter ring, active tab |
| Lilac accent | #B79CFF | #C7B3FF | Highlights, unread dot, "+N" badge |
| Background | #FAF8F6 (warm off-white) | #0B0B0F (soft black) | App background |
| Surface / card | #FFFFFF at 70% + blur | #1C1C22 at 70% + blur | Glass cards, sheets |
| Text primary | #111114 | #F5F5F7 | Titles, body |
| Text secondary | #6E6E73 | #A1A1A6 | Time stamps, hints |
| Success | #34C759 | #30D158 | Request accepted |
| Error | #FF3B30 | #FF453A | Failed upload |

Use Apple's system colours wherever a standard iOS control is used (switches, alerts).

### Typography (SF Pro, with Dynamic Type)

| Style | Size / weight | Use |
| --- | --- | --- |
| Large Title | 34 / Bold | Screen titles (Chats, Search) |
| Title 2 | 22 / Semibold | Section headers |
| Headline | 17 / Semibold | Names in chat list |
| Body | 17 / Regular | Messages, descriptions |
| Footnote | 13 / Regular | Time stamps, hints |
| Photo caption | 20 / Semibold, rounded (SF Pro Rounded) | Text on top of photos |

Text must scale with the user's iPhone text size setting (Dynamic Type).

### Shape and spacing

- Spacing scale: 4, 8, 12, 16, 24, 32
- Screen side margins: 16 on iPhone, 24+ on iPad and web
- Corner radius: cards 24, photos 20, buttons full pill, widget follows iOS widget corners
- Tap targets: at least 44 × 44

### Motion

- Spring animations (soft, slightly bouncy), 250–400 ms
- Photo arrival on widget or in chat: soft fade and scale-in
- Scratch-to-reveal: frosted layer clears where the finger moves, with a light haptic
- Sending: shutter button pulses, then a small "sent ✓" toast
- Respect "Reduce Motion": swap motion for simple fades

---

## 5. App screens (paste one at a time)

### 5.1 Welcome and sign-in
```
Moment welcome screen: full-bleed soft gradient background with a blurred collage of warm candid photos. App name "Moment" in large rounded type, tagline "share the moment you're in, with the people you love". Pill button "Get started". Next screen: email field and "Send code" button, then a 6-digit code entry screen. Native iOS keyboard, HIG style.
```

### 5.2 Pick a username
```
Moment "pick your username" screen: large title "Choose your username", text field with "@" prefix, live availability check ("@aarav is available ✓" in green), optional profile photo circle above it, pill button "Continue". Clean, warm, HIG style.
```

### 5.3 Search and connection requests
```
Moment search screen: large title "Find people", iOS search bar at top. Results list of people with round profile photo, name, @username and an "Add" pill button (changes to "Requested"). Below, a section "Requests" with incoming requests showing "Accept" (gradient pill) and "Decline" (plain text). Empty state illustration: "search a username to connect".
```

### 5.4 Chats list (home tab)
```
Moment chats list: large title "Chats", glass tab bar at bottom with tabs Chats, Camera (centre, gradient circle), Profile. Each row: round photo (or stacked photos for groups), name, preview of last moment as a tiny photo thumbnail with its text, time, lilac unread dot. A "+" button top right to create a group. Warm, airy, photo-led.
```

### 5.5 Chat screen (photos + text)
```
Moment chat screen: navigation bar with the person's or group's name and photo. The chat is photo-first: shared photos appear as large rounded cards (about 80% screen width) with their text caption on the photo and a time stamp. A reply photo sits side by side with the photo it answers, as one "moment pair". Normal text messages appear as simple rounded bubbles in between. Bottom bar: text field "message...", and a gradient camera button. Blurred (private) photos show frosted with "scratch to reveal".
```

### 5.6 Camera and add text
```
Moment camera screen: full-screen live camera, minimal controls. Large shutter button with a coral-to-peach gradient ring at bottom centre, flip-camera and flash icons (SF Symbols) on glass circles. After capture: the photo full screen, a tap-to-type caption in large rounded white text with soft shadow, a chip showing who it goes to (e.g. "to Riya ♥" or group name, tappable to change), and a gradient "Send" pill.
```

### 5.7 Photo viewer (opens from widget)
```
Moment photo viewer: full-screen photo, swipe left and right between new photos, small page dots at the bottom, sender's name and time on a glass pill at the top. If privacy mode is on, the photo starts covered by a frosted glass layer with the hint "scratch to reveal" and a finger icon. Bottom: "Reply with a photo" gradient pill.
```

### 5.8 Widget settings and profile
```
Moment settings screen in iOS grouped-list style: profile photo and @username at top. Sections: "Widget" (choose which chat the widget shows; privacy blur on/off for each person in the chat), "Notifications", "Privacy" (hide me from search toggle), "Account". Use native iOS switches and rows.
```

---

## 6. Widget designs

Widgets have to follow iOS widget rules: fixed sizes and shapes, taps and buttons only (no swiping or scrolling), no video, and they must look right in light, dark and tinted home-screen modes.

```
Design iPhone home-screen widgets for "Moment", iOS 18 style, in light, dark and tinted modes:

1. Small widget (square): the latest photo fills the widget edge to edge with rounded corners. Bottom-left glass pill with the sender's name and time ("Riya · 2m"). Small gradient camera button in the bottom-right corner.

2. Medium widget (wide): left half = latest photo received, right half = my last photo sent, as one "moment pair". Caption text on the photos. A gradient camera button at the centre bottom. If several new photos arrived: a lilac "+3" badge on the photo and small left and right arrow buttons on the sides.

3. Large widget: one big latest photo, caption on it, sender name and time, a row of 3 small thumbnails of earlier moments, and a camera button.

4. Lock-screen widgets: a small circle with the person's photo (monochrome style for the lock screen) and a rectangular one saying "new moment from Riya".

States to show for each size:
- New photo arrived
- My own photo just sent (shows my photo with "sent ✓")
- Privacy mode: photo frosted and blurred, label "new moment ♥ tap to reveal"
- Empty: soft gradient, "no moments yet, send the first one"
```

---

## 7. Responsive rules

| Device | Layout |
| --- | --- |
| iPhone SE (375pt) | Single column, photo cards ~90% width, tab bar at bottom |
| iPhone standard / Pro Max (393–440pt) | Same, photo cards ~80% width |
| iPad | Split view: chats list on the left, open chat on the right, photo cards max 480pt wide |
| Web (desktop) | Same split view as iPad, centred, max content width ~1100px; tab bar becomes a left sidebar |

Text sizes follow Dynamic Type on iPhone and iPad and scale smoothly on web. Nothing should depend on a fixed screen height.

---

## 8. Accessibility

- Colour contrast at least 4.5:1 for text (check text on photos: always add a soft shadow or glass pill behind it)
- Every icon button has a label (e.g. "Open camera", "Next photo")
- Works with VoiceOver, Dynamic Type and Reduce Motion
- Do not rely on colour alone (the unread dot also makes the name bold)

---

## 9. Do and don't

**Do**
- Let photos fill the space; keep the interface quiet
- Use native iOS patterns (tab bar, navigation bar, sheets, switches)
- Keep the gradient for primary actions only, so it stays special

**Don't**
- Add feeds, likes, follower counts or public profiles
- Use more than one gradient per screen
- Put long text on the widget
- Design swipe gestures inside the widget (iOS doesn't allow them)
