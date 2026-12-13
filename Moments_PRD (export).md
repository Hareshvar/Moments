# Moments\_PRD

Dec 13, 2026 · @Hareshvar G

## Overview

Moment is a home-screen photo widget for couples and small groups of close friends. You tap the widget, take a photo, add a line of text, and it lands on your partner's home screen in seconds. Your partner replies the same way. Inside the app, each connection or group has its own chat, where every shared photo collects and people can also send text.

One-line pitch: the fastest way to share the moment you're in with the few people you want to share it with.

What makes it different:

- Capture starts from the widget, not from inside an app
- Built for one person (a partner) or a small group of close friends, not a big circle
- Privacy mode: photos show blurred on the home screen until you scratch to reveal them

## Problem

Sharing a small moment with your partner takes too many steps. Today it means: unlock, open WhatsApp or Instagram, find the chat, open the camera, take the photo, send. By then the moment has often passed, or you don't bother.

The chat apps people use are also built for everyone they talk to. A quick "thinking of you" photo gets buried between work groups, family chats and forwards.

In India there is one more problem. Phones are often seen or used by family members, so a partner's photo popping up on screen can feel exposed. Many couples want a private space that doesn't announce itself.

## Target users

Primary user: couples aged 22–30 in India, both on iPhone, who are apart for most of the day.

| Persona | Situation | What they want |
| --- | --- | --- |
| Long-distance couple | Working in different cities, talk mostly at night | Feel part of each other's day without long calls |
| Same-city working couple | Both in offices all day, meet in the evening | Quick "look at this" moments during the day |
| Privacy-conscious couple | Lives with family, phone often seen by others | Share freely without photos showing on screen |

Second group: small groups of close friends (around 3–6 people), using the same widget. Couples stay the main focus for the first version.

## Competition and positioning

The main competitor is [Locket Widget](https://play.google.com/store/apps/details?id=com.locket.Locket), which already puts friends' photos on the home screen and has over 10 million downloads on Play Store. Moment is positioned as "Locket, but for your closest few: faster to send and private by default."

|  | Locket Widget | WhatsApp / Instagram | Moment |
| --- | --- | --- | --- |
| Who it's for | Up to 20 friends | Everyone | One partner or a small close-friends group |
| Steps to send a photo | Tap widget, app opens, shoot, send | Open app, find chat, shoot, send | Tap the widget's camera button, shoot, send |
| Photo on home screen | Yes, always visible | No | Yes, blurred in privacy mode |
| Reply style | Emoji reaction or photo | Chat | Photo reply or text, in a shared chat |

Complaints in Locket's reviews that Moment should avoid: widgets showing black or not loading, no upload from the gallery, and no video.

## Goals and success metrics

The main goal is to prove that couples share more small moments when sending takes one tap from the home screen.

North star metric: photo exchanges per couple per day (a photo plus a photo reply).

| Metric | What it tells us | Prototype target | Native app target |
| --- | --- | --- | --- |
| Time from widget tap to photo sent | Is it really faster? | Under 8 seconds | Under 3 seconds |
| Photos sent per couple per day | Do people use it? | 3+ | 5+ |
| Reply rate within 1 hour | Does it feel like a conversation? | 50% | 60% |
| Couples still active on day 7 | Does it stick? | Our own use, daily | 40% of test couples |
| Couples using privacy mode | Is privacy a real need? | Track only | Track only |

Targets are first guesses and will be updated after the first week of use.

## MVP features

P0 is needed for the first test week. P1 comes right after. P2 waits for the native app.

| Feature | Description | Priority |
| --- | --- | --- |
| Sign up and login | Email one-time code, then pick a unique username (like @hareshvar) | P0 |
| Add by username | Search a partner or friend by username and send a request; they accept to connect. Invite link as a backup. Option to hide your username from search | P0 |
| Home-screen widget | Two sizes, each with two tap areas: the photo opens the photo viewer, and a round gradient camera button opens the camera. **Small:** the latest photo in the chat fills the widget, with a "Riya · 2m" pill and a lilac "new" or "+N" badge while photos are unseen. After you send, it shows your photo ("sent ✓"); when a new photo arrives, it replaces it. **Medium:** a moment pair, with the latest photo received on the left and your last photo sent on the right, each with its caption. A lilac "new" badge shows on the received photo until it's seen, or "+N" when several are waiting, and arrow buttons step through them. In privacy mode, each half is blurred separately. Works in light, dark and tinted home-screen modes | P0 |
| Quick camera | The camera button on the widget opens straight to the camera | P0 |
| Add text | One short line on top of the photo | P0 |
| Send and receive | Photo uploads and appears on partner's widget | P0 |
| Privacy mode | Photo shows blurred on the widget until opened | P1 |
| Scratch to reveal | Rub the frosted layer away to see the photo | P1 |
| Reply | A Reply button in the photo viewer links your photo to the one it answers | P0 |
| Reply layout | Each person chooses how replies show in the photo viewer and the chat. **One at a time** (default): the reply shows on its own, with a "Replying to" thumbnail. **Side by side**: the reply shows next to the photo it answers, as one moment. On the widget, the layout follows its size: the small widget always shows one at a time, and the medium widget always shows the pair | P0 default, P1 side by side |
| Chats and groups | Each connection or group has a chat where every shared photo appears in order; users can also send text messages and scroll back through past moments | P0 |
| Notifications | Alert when a new photo arrives | P1 |
| Close-friends group | Add a few friends by username; a photo goes to everyone in the group; choose which group the widget shows | P1 |
| Lock-screen camera | Take a photo without unlocking (iOS 18+, native only) | P2 |
| Gallery upload | Send an existing photo | P2 |

## Inside the app

The widget is the fastest way in; the app is where people connect and where moments are kept.

1. **Search.** Find people by username and send a connection request.
2. **Requests.** Accept or decline incoming requests.
3. **Chats.** A list of one-to-one chats and groups, newest activity first. Users create a group by picking from their connections.
4. **Chat screen.** Shared photos appear in order, each with its line of text. A reply shows a small "Replying to" thumbnail, or sits beside the photo it answers if the user chose side by side. Users can also type text messages here, and a camera button sends a new photo.
5. **Widget settings.** Choose which chat the widget shows, turn privacy mode on or off, and choose the reply layout (one at a time or side by side). Each person sets these for their own screen.
6. **Photo viewer.** Opens when the photo on the widget is tapped. Swipe left and right through all new photos, newest first, with scratch-to-reveal for blurred ones.

## Key user flows

&#91;embedded content: core loop · send and reply\]

The core loop is a photo and a photo reply. Each side starts from the widget, so neither person has to open an app to find a chat.

First-time setup:

1. Download the app (or open the web app) and sign in with email.
2. Pick a username, then search your partner's username and send a request.
3. Partner accepts the request. You're connected.
4. Add the Moment widget to the home screen.
5. Choose whether privacy mode is on.

## Design

The app and widget follow the Stitch designs in `stitch_moment_ios_app_design/`: Apple-style layouts with warm coral-to-peach accents, frosted glass and photos as the hero. Designed screens: welcome and sign in, chats list, chat, camera and caption, and the small and medium widgets. Screens without a Stitch design yet (username, search and requests, photo viewer, settings) follow `Moment_Design.md` until they are designed.

## Out of scope

- Large friend circles of 10+ people (Locket already does this)
- Voice notes, video calls and stickers (WhatsApp already does these)
- Video, filters and editing tools
- A public feed, likes or followers
- Android, until the iPhone version is proven

## Technical approach

Moment is built with Expo (React Native) from day one. One codebase runs on iPhone through Expo Go, as a website for test couples, and later as the App Store app. The prototype needs no Mac and no paid Apple Developer account.

| Part | Prototype (now) | Native app (later) |
| --- | --- | --- |
| App screens | Expo (React Native, TypeScript), run on iPhone through Expo Go | Same Expo code |
| UI design | Stitch designs in `stitch_moment_ios_app_design/`, rebuilt in React Native with the same Tailwind styles | Same |
| Web version | Expo web build, hosted on Vercel, for test couples | Kept for sharing links |
| Widget | Scriptable app running a small JavaScript widget | Swift WidgetKit widget added inside the Expo project |
| Camera | Expo camera library | Same, plus lock-screen capture |
| Backend | Supabase: login, database, photo storage | Same |
| Notifications | Expo notifications in Expo Go | Apple push notifications |
| App build | None needed, Expo Go runs the code | Expo EAS Build in the cloud, installed through TestFlight |
| Build tool | Claude Code on a Windows laptop | Same, no Mac needed |
| Cost | Free | $99/year Apple Developer Program |

Platform limits to design around:

- iPhone widgets only respond to taps. Scratch-to-reveal happens on the screen that opens, not inside the widget. Swiping isn't supported in widgets either, so moving left and right through several photos uses small arrow buttons on the widget (native app) or a full-screen photo viewer that opens on tap (prototype).
- Widgets cannot show a live camera. The camera button opens the camera screen.
- iOS gives a small widget only one tap area. In the prototype, the small widget has no separate camera button: a tap opens the viewer, which has a camera button. The native app adds the button using iOS interactive widget buttons.
- In the prototype, widget arrow buttons can't change the photo without opening an app, so the medium widget shows the "+N" badge without arrows. The native app adds the arrows.
- Expo Go cannot run widget code, so the prototype widget lives in Scriptable.
- iOS decides how often widgets refresh, so a new photo can take minutes to appear in the prototype.
- Photos must be shrunk before the widget shows them, or the widget may show blank.
- Every tester has to install Scriptable and paste in the widget script.
- The camera may need small changes to work in the web version.

## Rollout plan

1. **Discovery (week 1).** Talk to 10–15 couples, including some who have used Locket. Check whether speed and privacy are real pain points.
2. **Prototype build (weeks 2–4).** Build the P0 features in Expo, test on iPhone through Expo Go, and set up the Scriptable widget.
3. **Own use (week 5).** Use it daily with my partner for 7 days. Record the portfolio video and note what feels slow or broken.
   - Move on only if we're still sending photos daily at the end of the week.
4. **Small test (weeks 6–7).** Share the web version with 5–10 couples and track the metrics above.
   - Move on only if at least 40% of couples are still active on day 7.
5. **Native app (after that).** Join the Apple Developer Program, add the WidgetKit widget and lock-screen capture to the same Expo project, build it with EAS Build, and invite couples through TestFlight.

## Risks and open questions

| Risk | Impact | What we'll do |
| --- | --- | --- |
| Couples already happy with WhatsApp or Locket | No reason to switch | Test this in discovery before building |
| Slow widget refresh in the prototype | Feels less "instant" than promised | Accept for the prototype, fix with push in the native app |
| Scriptable setup is too fiddly for testers | Few test couples finish setup | Write a short setup guide; help each couple set up |
| Both partners must use iPhone | Smaller test group | Note as a conscious scope choice; Android later |
| Private photos stored on a server | Trust and safety issue | Only the two paired users can see a photo; option to delete |

Open questions:

- [ ] Is privacy on the home screen a real worry for Indian couples, or just an assumption?
- [ ] Should photos disappear after a day, or be kept as a shared history?
- [ ] In a friends group, should the widget show the latest photo from anyone, or one photo per friend?
- [ ] Does adding text chat make Moment feel like another WhatsApp, or does the photo-first chat keep it different?
- [ ] What is the right refresh schedule for the prototype widget?
