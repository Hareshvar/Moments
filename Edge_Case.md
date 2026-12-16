# Moment: Edge Cases

Version 1.0 · December 13, 2026 · Based on `Moments_PRD (export).md`, `Architecture.md` and `Implementation.md`

This file lists what can go wrong or behave unexpectedly in Moment, and what the app should do in each case. Use it while building each phase: before a phase is marked done, every case tagged with that phase should behave as described.

**How to read the tables**

- **ID**: use it in test names and commit messages, for example `test: SEND-04 retry posts once`.
- **Phase**: the `Implementation.md` phase where the case is handled.
- **Priority**: **Must** (breaks trust, privacy or data if missed), **Should** (feels broken), **Nice** (polish).
- Copy in quotes follows the Stitch voice: short and lowercase.

## Contents

1. [Sign in and account](#1-sign-in-and-account)
2. [Username](#2-username)
3. [Connections and invites](#3-connections-and-invites)
4. [Camera and caption](#4-camera-and-caption)
5. [Sending and syncing](#5-sending-and-syncing)
6. [Chat and text messages](#6-chat-and-text-messages)
7. [Deleting](#7-deleting)
8. [Photo viewer and seen state](#8-photo-viewer-and-seen-state)
9. [Privacy mode and scratch to reveal](#9-privacy-mode-and-scratch-to-reveal)
10. [Replies and reply layout](#10-replies-and-reply-layout)
11. [Widget feed](#11-widget-feed)
12. [Widget display and taps](#12-widget-display-and-taps)
13. [Widget setup and tokens](#13-widget-setup-and-tokens)
14. [Network, backend and platform](#14-network-backend-and-platform)
15. [Accessibility and display](#15-accessibility-and-display)
16. [Basic security](#16-basic-security)
17. [P1: Notifications](#17-p1-notifications)
18. [P1: Side-by-side layout](#18-p1-side-by-side-layout)
19. [P1: Groups](#19-p1-groups)
20. [Decisions this file adds](#20-decisions-this-file-adds)
21. [Resolved questions](#21-resolved-questions)

---

## 1. Sign in and account

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| AUTH-01 | Email typed with spaces or capitals | Trim spaces and lowercase before sending the code | 1 | Must |
| AUTH-02 | Email format is wrong | "Send code" stays disabled; hint "that email doesn't look right" | 1 | Should |
| AUTH-03 | Typo in a valid-looking email, so the code never arrives | Code screen shows the email with a "change" link back to the email screen | 1 | Should |
| AUTH-04 | Code doesn't arrive (spam folder, Gmail delay) | After 30 seconds, hint "check spam, or resend". "Resend code" unlocks after 60 seconds | 1 | Should |
| AUTH-05 | Wrong code | Boxes shake gently, clear, and show "that code didn't work". Focus returns to the first box | 1 | Must |
| AUTH-06 | Expired code | "this code has expired" with a "send a new code" button | 1 | Must |
| AUTH-07 | Too many attempts or too many codes requested | Show Supabase's wait time: "too many tries, try again in a minute". No retry loop | 1 | Must |
| AUTH-08 | Code pasted from the email, or filled in by iOS | All 6 boxes fill from one paste; checks automatically | 1 | Should |
| AUTH-09 | "Verify & continue" tapped twice, or auto-check and tap at once | Only one check runs; button shows a spinner and is disabled | 1 | Must |
| AUTH-10 | Older code used after a newer one was sent | Rejected as expired; same message as AUTH-06 | 1 | Should |
| AUTH-11 | Signed in, but quit before choosing a username | Next open goes straight to the username screen | 1 | Must |
| AUTH-12 | Same account signed in on Expo Go and Safari | Both work; data stays in step through the database | 1 | Should |
| AUTH-13 | Session expires while the app is closed | Refreshed silently on open; if refresh fails, go to sign in and keep the path the user was opening | 1 | Must |
| AUTH-14 | Widget opens `/view` or `/camera` while signed out | Sign in, then land on the page they meant to open (Implementation 1.4) | 1 | Must |
| AUTH-15 | Sign out while a photo is still sending | Ask "a moment is still sending. sign out anyway?" | 3 | Should |
| AUTH-16 | Sign out | Clears local data and cached images; the widget keeps working (its token is separate) | 4 | Should |
| AUTH-17 | Person wants to delete their account | Not built in P0. Settings shows "email us to delete your account" | 6 | Nice |

## 2. Username

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| USER-01 | Capitals typed | Shown and saved in lowercase as they type | 1 | Must |
| USER-02 | "@" typed at the start | Ignored; the field already shows "@" | 1 | Should |
| USER-03 | Spaces, emoji or symbols other than `_` and `.` | Not accepted; hint "letters, numbers, _ and . only" | 1 | Must |
| USER-04 | Shorter than 3 or longer than 20 characters | Continue disabled; hint shows the limit | 1 | Must |
| USER-05 | Starts with a number or symbol | Hint "start with a letter" | 1 | Should |
| USER-06 | Reserved names (`moment`, `admin`, `support`, `help`) | Shown as taken | 1 | Nice |
| USER-07 | Name was free when checked but taken before Continue | Save fails cleanly: "someone just took that one", field stays filled | 1 | Must |
| USER-08 | Typing fast | Check runs 400 ms after typing stops; older results are ignored when they arrive late | 1 | Should |
| USER-09 | Check fails (offline) | "couldn't check right now"; Continue still tries, and the database decides | 1 | Should |
| USER-10 | Wants to change username later | Not in P0. Settings shows the username without an edit option | 4 | Nice |

## 3. Connections and invites

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| CONN-01 | Searches own username | Shows "that's you ♥", no Add button | 2 | Should |
| CONN-02 | Searches a name that doesn't exist, or is hidden | Same result for both: "no one with that username". Never hints that a hidden user exists | 2 | Must |
| CONN-03 | Partial search ("riy" for "riya") | No result; search is exact only (Architecture 6) | 2 | Must |
| CONN-04 | Adds someone already connected | Row shows "connected" and opens the chat | 2 | Should |
| CONN-05 | Taps Add twice | One request; button shows "Requested" straight away | 2 | Must |
| CONN-06 | Both people send each other a request | Accepting either one creates one chat; the other request is marked accepted too | 2 | Must |
| CONN-07 | Request is declined | Sender keeps seeing "Requested" and is never told; no new request to that person for 24 hours | 2 | Should |
| CONN-08 | Request accepted while the sender's app is open | Chat appears through Realtime without a refresh | 2 | Should |
| CONN-09 | Accept tapped twice, or on two devices | One chat, thanks to `direct_key` | 2 | Must |
| CONN-10 | Someone hides from search with a pending request | Pending requests still work; only search is affected | 2 | Should |
| CONN-11 | Opens own invite link | "this is your own invite. send it to your person" | 2 | Should |
| CONN-12 | Invite link expired or already used | "this invite has expired. ask for a new one" | 2 | Must |
| CONN-13 | Invite opened by someone already connected | Opens the existing chat | 2 | Should |
| CONN-14 | Invite opened while signed out | Sign up or sign in first, then come back to the invite (same path rule as AUTH-14) | 2 | Must |
| CONN-15 | Invite opened in a browser other than Safari, or on Android | It works on the web; the widget won't, and the page says so | 2 | Nice |
| CONN-16 | Connects with a second person in P0 | Allowed. A second direct chat is created; the widget stays on the first until changed in settings | 2 | Should |
| CONN-17 | Wants to remove or block a connection | Not in P0; added before inviting anyone beyond the two of you (section 21) | — | — |

## 4. Camera and caption

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| CAM-01 | Camera permission asked for the first time | Explain first: "Moment needs your camera to send moments", then the system prompt | 3 | Must |
| CAM-02 | Permission refused | Friendly screen with "open Settings" (device) or "try again" (web). Never a black screen | 3 | Must |
| CAM-03 | Permission removed later in iOS Settings | Same as CAM-02 next time the camera opens | 3 | Must |
| CAM-04 | Live camera fails on web | Button "use iPhone camera" opens the file input with `capture` (Architecture 7.2) | 3 | Must |
| CAM-05 | Web opened over plain `http` (dev on the local network) | Safari blocks the camera on `http`. Test the web camera only on the Vercel `https` address | 0 | Must |
| CAM-06 | Flash not supported (web, front camera) | Flash button hidden | 3 | Should |
| CAM-07 | Front camera photo | Saved as the person sees it in the preview (mirrored), so text in the shot matches what they saw | 3 | Nice |
| CAM-08 | Photo taken sideways | Rotated correctly from its orientation data before resizing | 3 | Must |
| CAM-09 | File input returns a HEIC or very large photo | Converted and resized by the image pipeline like any photo | 3 | Must |
| CAM-10 | Caption over 60 characters | Typing stops at 60; count shows from 50. Emoji count as one character each | 3 | Must |
| CAM-11 | Caption is only spaces or line breaks | Saved as no caption | 3 | Should |
| CAM-12 | Line break typed in the caption | Return key sends nothing new; captions are one line | 3 | Should |
| CAM-13 | Close tapped after taking a photo | Ask "discard this moment?" | 3 | Should |
| CAM-14 | Camera opened with no connections yet | "connect with your person first" with a button to search | 3 | Must |
| CAM-15 | Camera opened from the widget, but the widget chat no longer exists | Fall back to the most recent chat; if none, CAM-14 | 3 | Should |
| CAM-16 | Recipient chip tapped with only one chat | Chip shows the name but doesn't open a list | 3 | Nice |
| CAM-17 | Shutter tapped repeatedly | One photo; shutter ignores taps until the photo is ready | 3 | Must |
| CAM-18 | Phone call or app switch while the camera is open | Camera pauses and resumes on return; a taken photo and caption are kept | 3 | Should |

## 5. Sending and syncing

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| SEND-01 | Send tapped twice | One message; button disabled after the first tap | 3 | Must |
| SEND-02 | Offline when Send is tapped | Photo appears in the chat with "waiting for connection" and sends when back online while the app is open | 3 | Must |
| SEND-03 | Connection drops mid-upload | Shows "Retry". Retry reuses the same message id and overwrites the same file paths | 3 | Must |
| SEND-04 | Uploads succeed but saving the message fails | Retry skips finished uploads and only saves the message. Never two messages | 3 | Must |
| SEND-05 | App closed or killed before the send finishes | The photo isn't sent. P0 keeps sends in memory only (see section 20) | 3 | Should |
| SEND-06 | Safari moves to the background during upload | iOS may pause the page; the upload resumes or shows Retry on return | 3 | Should |
| SEND-07 | Slow network | Progress ring on the photo in the chat; nothing blocks the camera from closing | 3 | Should |
| SEND-08 | Phone clock is wrong | Message time comes from the server, so order is correct for both people | 3 | Must |
| SEND-09 | Two messages with the same timestamp | Order by time, then by id, the same on both phones | 3 | Should |
| SEND-10 | Partner's app is in the background when a photo arrives | Realtime reconnects on return, and the chat refetches anything missed | 3 | Must |
| SEND-11 | Realtime drops silently (phone asleep, network change) | Refetch on app focus and on reconnect | 3 | Must |
| SEND-12 | Image pipeline fails on a corrupt photo | "couldn't use this photo, try again"; return to the camera | 3 | Should |
| SEND-13 | Storage is full on the free plan | Send fails with "Moment is out of space". Watch usage in the dashboard | 3 | Nice |

## 6. Chat and text messages

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| CHAT-01 | New chat, no messages yet | Empty state: "no moments yet, send the first one" with the camera button | 3 | Must |
| CHAT-02 | Empty or spaces-only text | Send button disabled | 3 | Must |
| CHAT-03 | Text over 1,000 characters | Typing stops at 1,000; count shows from 900 | 3 | Should |
| CHAT-04 | Links in text | Shown as plain text in P0 | 3 | Nice |
| CHAT-05 | Long words or long links | Wrap inside the bubble; never widen the screen | 3 | Should |
| CHAT-06 | New message arrives while scrolled up | Don't jump; show a "new moment ↓" pill | 3 | Should |
| CHAT-07 | Older messages load while new ones arrive | Position stays where the person was reading | 3 | Should |
| CHAT-08 | Very long history | Loads 30 at a time; scrolling stays smooth | 3 | Should |
| CHAT-09 | Signed photo address expires while the chat is open | Fetched again quietly when an image fails to load | 3 | Must |
| CHAT-10 | Photo fails to load | Card shows a soft placeholder with "tap to retry", never a broken image | 3 | Should |
| CHAT-11 | Partner has no profile photo | Avatar shows their initial on a soft gradient | 2 | Should |
| CHAT-12 | Partner never opened the app since connecting | Header shows nothing instead of "active" | 3 | Nice |
| CHAT-13 | Text messages and the widget | Text never appears on the widget and never counts as "new" for the badge | 5 | Must |

## 7. Deleting

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| DEL-01 | Sender deletes a photo | Shows "moment deleted" for both. The three image files are also removed from storage (see section 20) | 3 | Must |
| DEL-02 | Someone tries to delete the other person's message | No delete option; the database refuses it anyway | 3 | Must |
| DEL-03 | Deleted photo was on the partner's widget | Feed falls back to the previous photo; the widget updates on its next refresh | 5 | Must |
| DEL-04 | Deleted while the partner has it open in the viewer | Viewer replaces it with "moment deleted" and moves to the next | 4 | Should |
| DEL-05 | Deleted photo had a reply | Reply stays; its "Replying to" thumbnail shows "deleted" | 4 | Should |
| DEL-06 | Deleted photo was unseen | Stops counting toward the badge | 4 | Must |
| DEL-07 | Delete tapped while the photo is still sending | Cancel the send; nothing is saved | 3 | Should |
| DEL-08 | Delete while offline | "can't delete while offline"; nothing changes | 3 | Should |

## 8. Photo viewer and seen state

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| VIEW-01 | No chats yet | "connect with your person first" with a search button | 4 | Must |
| VIEW-02 | Chat has no photos | "nothing new yet... go make one" with the camera button | 4 | Must |
| VIEW-03 | No unseen photos | Shows the latest photo, as in Architecture 7.3 | 4 | Must |
| VIEW-04 | Several chats | Viewer shows the widget's chat only | 4 | Must |
| VIEW-05 | New photo arrives while viewing | Don't change the current photo; show "1 new" at the top that jumps to it | 4 | Should |
| VIEW-06 | Quick swipe past a clear photo | Marked seen only after it's on screen for about 1 second | 4 | Should |
| VIEW-07 | Own photos | Never count as unseen and are never marked | 4 | Must |
| VIEW-08 | Seen on one device | Seen everywhere, including the widget badge after its next refresh | 4 | Must |
| VIEW-09 | Marking seen fails (offline) | Try again when back online; the photo still shows as seen on this screen | 4 | Should |
| VIEW-10 | Only one photo | No page dots and no arrows | 4 | Nice |
| VIEW-11 | Many unseen photos | Page dots cap at 7 with smaller dots at the ends | 4 | Nice |
| VIEW-12 | Viewer left with the back gesture or close | Returns to the chats list, not a blank page | 4 | Should |

## 9. Privacy mode and scratch to reveal

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| PRIV-01 | Privacy on | The clear photo is never downloaded until revealing starts (Implementation 4.3) | 4 | Must |
| PRIV-02 | Privacy on, widget | Only blurred images and no captions reach the widget, for both photos (Architecture 8.1) | 5 | Must |
| PRIV-03 | Privacy on, own photos in the app | Shown clearly in the chat and viewer; blurred only on the widget | 4 | Must |
| PRIV-04 | Turned on while unseen photos exist | They become covered straight away; the widget blurs on its next refresh | 4 | Must |
| PRIV-05 | Turned off | Unseen photos show clearly and count as seen when shown; the widget clears on its next refresh | 4 | Must |
| PRIV-06 | Partner has privacy on, you don't | Your screens are unaffected | 4 | Must |
| PRIV-07 | Revealed photo | Clear in the app from then on; stays blurred on the widget | 4 | Must |
| PRIV-08 | Rubbing stops halfway | Cover stays partly cleared while the screen is open; resets if they leave | 4 | Should |
| PRIV-09 | Two fingers, or a very fast rub | Counts both paths; no crash or freeze | 4 | Should |
| PRIV-10 | Rubbing at the screen edge | Never turns the page or triggers the back gesture (Implementation 4.2) | 4 | Must |
| PRIV-11 | VoiceOver user | Cover offers a "reveal" action, since rubbing isn't possible | 6 | Must |
| PRIV-12 | Reduce Motion on | Cover fades instead of animating | 4 | Should |
| PRIV-13 | Very small screen (iPhone SE) | 50% threshold is still easy to reach | 4 | Should |
| PRIV-14 | Notification with privacy on | Never shows the photo or caption, whatever the setting (Architecture 9) | 7 | Must |
| PRIV-15 | Screenshot of a revealed photo | Can't be prevented on web or in Expo Go. Out of scope | — | — |
| PRIV-16 | Widget chat changed to a chat with a different privacy setting | Widget follows the new chat's setting on its next refresh | 5 | Must |

## 10. Replies and reply layout

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| REP-01 | Reply button on your own photo | Hidden; you reply to your partner's photos | 4 | Should |
| REP-02 | Replying to a photo deleted while the camera is open | Sends as a normal photo; toast "original was deleted" | 4 | Should |
| REP-03 | Reply to a reply | Allowed. Each reply links only to the photo it answers | 4 | Should |
| REP-04 | Several replies to the same photo | All link to it; each shows its own "Replying to" thumbnail | 4 | Should |
| REP-05 | Reply to a text message | Not possible; Reply only appears on photos | 4 | Must |
| REP-06 | "Replying to" thumbnail of a covered photo | Blurred too, until that photo is revealed | 4 | Must |
| REP-07 | Tapping "Replying to" when the original isn't loaded yet | Loads older messages until it's found, then scrolls to it | 4 | Nice |

## 11. Widget feed

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| FEED-01 | No token or a wrong token | `401` with `{ "state": "revoked" }` | 5 | Must |
| FEED-02 | Revoked token | Same as FEED-01 | 5 | Must |
| FEED-03 | User has no widget chat yet | `state: "empty"` | 5 | Must |
| FEED-04 | Only your photos exist | `received` is null, `latest` is `sent` | 5 | Must |
| FEED-05 | Only partner's photos exist | `sent` is null, `latest` is `received` | 5 | Must |
| FEED-06 | Latest message is text | Ignored; feed shows the latest photos | 5 | Must |
| FEED-07 | Latest photo deleted | Feed uses the previous photo | 5 | Must |
| FEED-08 | Many unseen photos | `newCount` is the real number; the widget caps the badge (WID-05) | 5 | Should |
| FEED-09 | Privacy on | Both image addresses point to `blur`, both captions null (test in `select.test.ts`) | 5 | Must |
| FEED-10 | Feed called very often | Cheap enough for every refresh; returns in under 1 second | 5 | Should |
| FEED-11 | Storage signing fails | Return the last good data without images rather than an error; the widget keeps its cache | 5 | Should |

## 12. Widget display and taps

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| WID-01 | First load with no network | "open Moment to load your moments" instead of a black widget | 5 | Must |
| WID-02 | Later load with no network | Last cached widget (Architecture 8.2) | 5 | Must |
| WID-03 | Image address expired before the script downloads it | The script downloads images in the same run it fetches the feed, then shows the saved files | 5 | Must |
| WID-04 | One unseen photo | Badge "new" | 5 | Must |
| WID-05 | Many unseen photos | Badge shows the total ("+4" for 4) and caps at "+9" so it fits | 5 | Should |
| WID-06 | Times on a cached widget | Times use iOS's live relative time if Scriptable supports it; otherwise they show the time of day | 5 | Should |
| WID-07 | Very long caption or name | One line with "…"; never pushes the camera button | 5 | Must |
| WID-08 | Portrait or landscape photos | Cropped to fill, centred | 5 | Must |
| WID-09 | Dark mode changes while the widget is on screen | Colours change with it | 5 | Should |
| WID-10 | Tinted or clear home screen (iOS 18) | Scriptable gets iOS's treatment; checked by eye and accepted (Architecture 8.2) | 5 | Nice |
| WID-11 | Tap on the medium widget's gap or badge | Opens the viewer, like the photo | 5 | Should |
| WID-12 | Small widget tapped | Opens the viewer (no separate camera tap in the prototype) | 5 | Must |
| WID-13 | Tap while signed out in Safari | AUTH-14 | 5 | Must |
| WID-14 | Low Power Mode or a quiet phone | iOS refreshes less often; accepted and noted in the setup guide | 5 | Nice |
| WID-15 | Widget not refreshed for hours | When opened, the app shows the truth; the widget catches up on its next refresh | 5 | Should |
| WID-16 | Two Moment widgets on one home screen | Both work from the same token | 5 | Nice |

## 13. Widget setup and tokens

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| TOK-01 | Widget added before the script is set up | Scriptable shows its own message; the setup guide covers this step | 5 | Should |
| TOK-02 | "Copy widget script" tapped twice | Second tap revokes the first token. Warn: "this resets your existing widget" | 5 | Must |
| TOK-03 | Script copied but never pasted | Harmless; it stays valid until reset | 5 | Nice |
| TOK-04 | Script shared with someone else by mistake | "Reset widget" revokes it; the guide says to keep the script private | 5 | Must |
| TOK-05 | Clipboard copy fails on web | Show the script in a box to select and copy by hand | 5 | Should |
| TOK-06 | Signed out of the app | Widget keeps working, because the token is separate (AUTH-16) | 5 | Should |
| TOK-07 | Widget script from an older version | The feed keeps old fields working, or the widget shows "update your Moment widget" | 5 | Nice |

## 14. Network, backend and platform

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| NET-01 | Offline when the app opens | Cached chats show with an "offline" banner; actions that need the network say so | 6 | Must |
| NET-02 | Supabase project paused after a quiet week | "Moment is waking up, try again in a minute" instead of a raw error (Architecture 11) | 6 | Should |
| NET-03 | Safari clears stored data after about 7 days without a visit (for sites not on the Home Screen) | The person is signed out and signs in again with a code; the widget keeps working | 6 | Should |
| NET-04 | Widget opens Safari, but the person uses the Home Screen web app | They're separate logins (Architecture 8.4); the setup guide says to sign in to both | 5 | Should |
| NET-05 | Expo Go dev server is off | The widget always uses the Vercel address, never Expo Go, for daily use | 5 | Must |
| NET-06 | Gmail daily sending limit or a blocked app password | Codes stop arriving; fallback in Implementation "Build risks" | 1 | Nice |
| NET-07 | Several Safari tabs open | All stay in step; no duplicate messages | 3 | Nice |
| NET-08 | Time zones and "Yesterday" | Relative times use the phone's local time | 3 | Should |
| NET-09 | Vercel deploy while someone is using the app | Next page load gets the new version; nothing breaks mid-session | 6 | Nice |

## 15. Accessibility and display

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| A11Y-01 | Largest text size | Nothing cut off; long text wraps; the tab bar still fits | 6 | Must |
| A11Y-02 | iPhone SE (375 pt) | Photo cards 90% wide; nothing overlaps | 6 | Must |
| A11Y-03 | Pro Max (440 pt) and desktop web | Content stays centred at phone width (Implementation 6.4) | 6 | Should |
| A11Y-04 | VoiceOver | Every icon button reads its Stitch label; photos read caption, sender and time | 6 | Must |
| A11Y-05 | Text over bright photos | Always on a scrim or glass pill (Architecture 10.4) | 3 | Must |
| A11Y-06 | Reduce Motion | Springs become fades everywhere | 6 | Should |
| A11Y-07 | Keyboard covers the message field or code boxes | Content moves up; the field stays visible | 1 | Must |

## 16. Basic security

Security is basic by decision (Architecture 1), but these keep private photos private.

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| SEC-01 | Stranger requests another chat's messages | Gets nothing (automated test, Implementation "Testing") | 2 | Must |
| SEC-02 | Stranger guesses a photo's storage path | Download refused by the storage rules | 3 | Must |
| SEC-03 | Photo address copied and shared | Works for 10 minutes at most, then expires | 3 | Should |
| SEC-04 | Invite codes guessed | Codes are random, at least 10 characters, and expire | 2 | Must |
| SEC-05 | Someone tries usernames to find hidden people | `find_user` treats hidden and missing the same (CONN-02) | 2 | Must |
| SEC-06 | Someone changes another person's privacy setting | Refused; you can update only your own row (Architecture 6.1) | 2 | Must |
| SEC-07 | Secret keys in the app bundle | Only the publishable key ships; the secret key stays in Edge Functions (Architecture 11) | 0 | Must |

## 17. P1: Notifications

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| NOTI-01 | Web app not on the Home Screen | Settings explains the step first; the permission button is hidden | 7 | Must |
| NOTI-02 | Permission refused | Settings shows "notifications are off" with how to turn them on in iOS Settings | 7 | Should |
| NOTI-03 | Own message | Never notifies the sender | 7 | Must |
| NOTI-04 | Subscription no longer valid | Deleted when the push service rejects it | 7 | Should |
| NOTI-05 | Several photos quickly | One notification that updates, not a stack | 7 | Nice |
| NOTI-06 | Tapped | Opens `/view` for that chat | 7 | Must |
| NOTI-07 | Text messages | Notify as "New message from @username", without the text | 7 | Should |

## 18. P1: Side-by-side layout

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| PAIR-01 | Reply arrives before the original has loaded | Show as one at a time until both are loaded | 7 | Should |
| PAIR-02 | Several replies to one photo | First reply pairs with the original; later replies show one at a time | 7 | Should |
| PAIR-03 | One photo in the pair is covered | Only that side is frosted (Architecture 7.3) | 7 | Must |
| PAIR-04 | Original deleted | Reply shows alone | 7 | Should |
| PAIR-05 | Setting changed | Only your own chat and viewer change (Implementation 7b) | 7 | Must |

## 19. P1: Groups

| ID | Scenario | What should happen | Phase | Priority |
| --- | --- | --- | --- | --- |
| GRP-01 | Picks fewer than 2 or more than 5 other people | Create disabled; hint "3–6 people including you" | 7 | Must |
| GRP-02 | Empty or very long group name | Required; 30 characters at most | 7 | Should |
| GRP-03 | Widget shows a group | `received` is the latest photo from anyone else; the pill names the sender | 7 | Must |
| GRP-04 | Unseen count in a group | Counts photos from everyone else | 7 | Should |
| GRP-05 | Leaving or removing members | Anyone can leave from the chat's settings; their photos stay; nobody can remove someone else in P1 | 7 | Should |

---

## 20. Decisions this file adds

These were agreed and added to `Architecture.md` (section 2 and the sections named there).

| Topic | Decision | Cases |
| --- | --- | --- |
| Deleting | Deleting a photo also removes its three files from storage, not just marks the row deleted, so a deleted photo can't be fetched again | DEL-01 |
| Pending sends | Kept in memory only in P0. Closing the app mid-send loses that photo | SEND-05 |
| Declined requests | Silent to the sender; a new request to the same person waits 24 hours | CONN-07 |
| Seen timing | A clear photo counts as seen after about 1 second on screen | VIEW-06 |
| Reply button | Shown only on your partner's photos | REP-01, REP-05 |
| Badge count | "new" for 1 unseen photo, the total for more ("+4"), never more than "+9" | WID-04, WID-05 |
| Widget images | The script downloads images in the same run as the feed and shows saved files | WID-03 |
| Accessibility reveal | VoiceOver gets a "reveal" action on covered photos | PRIV-11 |

## 21. Resolved questions

| Question | Decision |
| --- | --- |
| What does "+N" count? | The total unseen, so 2 unseen shows "+2" |
| Removing a connection or blocking | Not in P0; add both before inviting anyone beyond the two of you |
| Keeping failed sends after the app closes | Not in P0; revisit if it happens in a week of real use |
| Leaving a group | Anyone can leave; photos stay; the last person out removes the group. No removing others in P1 |
