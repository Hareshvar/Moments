// Moment widget for Scriptable (Architecture 8, Implementation 5.3).
//
// Set up from Moment: Profile → Widget → "Copy widget script". Paste it into a new
// Scriptable script, then add a Scriptable widget (small or medium) to your Home
// Screen and choose this script. Keep it private: it holds your widget key. "Reset
// widget" in Moment makes this copy stop working.

// --- Filled in by Moment ----------------------------------------------------------
const TOKEN = '__TOKEN__';
const FEED_URL = '__FEED_URL__';
const APP_URL = '__APP_URL__';
// ----------------------------------------------------------------------------------

const REFRESH_MINUTES = 5;
const FETCH_TIMEOUT_SECONDS = 8;

// Colours from src/theme/tokens.ts.
const T = {
  coral: '#FF6B6B',
  peach: '#FFB38A',
  light: {
    background: '#FAF8F6',
    surface: '#FFFFFF',
    onSurface: '#111114',
    muted: '#6E6E73',
    accent: '#B79CFF',
  },
  dark: {
    background: '#0B0B0F',
    surface: '#1C1C22',
    container: '#26262E',
    onSurface: '#F5F5F7',
    muted: '#A1A1A6',
    accent: '#C7B3FF',
  },
  onAccent: '#111114',
};

const isDark = Device.isUsingDarkAppearance();
const P = isDark ? T.dark : T.light;
const fm = FileManager.local();
const dir = fm.joinPath(fm.documentsDirectory(), 'moment-widget');

// ----------------------------------------------------------------------------------
// Feed and cache
// ----------------------------------------------------------------------------------

function ensureDir() {
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
}

function readJSON(name) {
  const path = fm.joinPath(dir, name);
  if (!fm.fileExists(path)) return null;
  try {
    return JSON.parse(fm.readString(path));
  } catch (e) {
    return null;
  }
}

function writeJSON(name, value) {
  ensureDir();
  fm.writeString(fm.joinPath(dir, name), JSON.stringify(value));
}

function imagePath(side) {
  return fm.joinPath(dir, side + '.jpg');
}

function clearCache() {
  if (fm.fileExists(dir)) fm.remove(dir);
}

/**
 * Downloads each image in the same run as the feed, because the addresses expire after
 * 10 minutes (WID-03). An image is kept if it's still the same photo, so a failed
 * download or a missing address never blanks the widget (FEED-11).
 */
async function saveImages(feed, oldMeta) {
  ensureDir();
  const meta = {};
  for (const side of ['received', 'sent']) {
    const item = feed[side];
    const path = imagePath(side);
    if (!item) {
      if (fm.fileExists(path)) fm.remove(path);
      continue;
    }
    const key = item.messageId + (feed.privacy ? ':blur' : ':clear');
    const old = oldMeta && oldMeta[side];
    if (old === key && fm.fileExists(path)) {
      meta[side] = key;
      continue;
    }
    if (item.imageUrl) {
      try {
        const req = new Request(item.imageUrl);
        req.timeoutInterval = FETCH_TIMEOUT_SECONDS;
        fm.writeImage(path, await req.loadImage());
        meta[side] = key;
        continue;
      } catch (e) {
        // Falls through to whatever is cached.
      }
    }
    // Never show a clear cached photo once privacy is on.
    if (old && old.endsWith(':clear') && feed.privacy && fm.fileExists(path)) fm.remove(path);
    else if (old && fm.fileExists(path)) meta[side] = old;
  }
  return meta;
}

function loadImage(side) {
  const path = imagePath(side);
  return fm.fileExists(path) ? fm.readImage(path) : null;
}

/** { kind: 'feed', feed, fromCache } | { kind: 'revoked' } | { kind: 'setup' } | { kind: 'offline' } */
async function load() {
  if (TOKEN.length !== 64) return { kind: 'setup' };

  try {
    const req = new Request(FEED_URL);
    req.headers = { 'x-widget-token': TOKEN };
    req.timeoutInterval = FETCH_TIMEOUT_SECONDS;
    const body = await req.loadString();
    const status = req.response ? req.response.statusCode : 0;

    if (status === 401) {
      clearCache();
      return { kind: 'revoked' };
    }
    if (status === 200) {
      const feed = JSON.parse(body);
      const meta = await saveImages(feed, readJSON('meta.json'));
      writeJSON('meta.json', meta);
      writeJSON('feed.json', feed);
      return { kind: 'feed', feed, fromCache: false };
    }
  } catch (e) {
    // Offline or the server didn't answer: use the cache below.
  }

  // Offline: the last widget, never a black one (WID-02).
  const cached = readJSON('feed.json');
  if (cached) return { kind: 'feed', feed: cached, fromCache: true };
  return { kind: 'offline' }; // First load with no network (WID-01).
}

// ----------------------------------------------------------------------------------
// Words
// ----------------------------------------------------------------------------------

/** "now", "2m", "1h", "Yesterday", or the date. A cached widget shows the time of day (WID-06). */
function timeLabel(iso, fromCache) {
  const then = new Date(iso);
  if (fromCache) {
    const df = new DateFormatter();
    df.useNoDateStyle();
    df.useShortTimeStyle();
    return df.string(then);
  }
  const diff = Date.now() - then.getTime();
  const minute = 60 * 1000;
  if (diff < minute) return 'now';
  if (diff < 60 * minute) return Math.floor(diff / minute) + 'm';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (then >= today) return Math.floor(diff / (60 * minute)) + 'h';
  const yesterday = new Date(today.getTime() - 24 * 60 * minute);
  if (then >= yesterday) return 'Yesterday';
  const df = new DateFormatter();
  df.dateFormat = 'd MMM';
  return df.string(then);
}

/** "new" for one unseen photo, the total for more, capped at "+9" (WID-04, WID-05). */
function badgeLabel(count) {
  if (!count || count <= 0) return null;
  if (count === 1) return 'new';
  return '+' + Math.min(count, 9);
}

// ----------------------------------------------------------------------------------
// Sizes
// ----------------------------------------------------------------------------------

/** Widget sizes in points by screen size (portrait). Unknown phones use the Stitch sizes. */
function widgetSize(family) {
  const s = Device.screenSize();
  const w = Math.round(Math.min(s.width, s.height));
  const h = Math.round(Math.max(s.width, s.height));
  const table = {
    '440x956': [170, 364, 170],
    '430x932': [170, 364, 170],
    '428x926': [170, 364, 170],
    '414x896': [169, 360, 169],
    '414x736': [159, 348, 157],
    '402x874': [162, 344, 162],
    '393x852': [158, 338, 158],
    '390x844': [158, 338, 158],
    '375x812': [155, 329, 155],
    '375x667': [148, 321, 148],
    '360x780': [155, 329, 155],
    '320x568': [141, 292, 141],
  };
  const row = table[w + 'x' + h] || [158, 338, 158];
  return family === 'small' ? new Size(row[0], row[0]) : new Size(row[1], row[2]);
}

// ----------------------------------------------------------------------------------
// Drawing (photos, scrims and the gradient go into one background image)
// ----------------------------------------------------------------------------------

function color(hex, alpha) {
  return new Color(hex, alpha === undefined ? 1 : alpha);
}

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.substr(i, 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.substr(i, 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function newContext(size) {
  const dc = new DrawContext();
  dc.size = size;
  dc.opaque = false;
  dc.respectScreenScale = true;
  return dc;
}

/** Vertical gradient from `from` to `to`, drawn in thin bands. */
function fillGradient(dc, rect, from, to, fromAlpha, toAlpha) {
  const bands = Math.max(1, Math.ceil(rect.height));
  for (let i = 0; i < bands; i++) {
    const t = i / Math.max(1, bands - 1);
    const a = fromAlpha === undefined ? 1 : fromAlpha + (toAlpha - fromAlpha) * t;
    dc.setFillColor(color(mix(from, to, t), a));
    dc.fillRect(new Rect(rect.x, rect.y + i, rect.width, 1.2));
  }
}

/** The photo cropped to fill, centred (WID-08), with an optional dark scrim at the bottom. */
function photoImage(img, size, scrim) {
  const dc = newContext(size);
  dc.setFillColor(color(isDark ? T.dark.container : '#F2EFEA'));
  dc.fillRect(new Rect(0, 0, size.width, size.height));
  if (img) {
    const scale = Math.max(size.width / img.size.width, size.height / img.size.height);
    const w = img.size.width * scale;
    const h = img.size.height * scale;
    dc.drawImageInRect(img, new Rect((size.width - w) / 2, (size.height - h) / 2, w, h));
  }
  if (scrim) {
    const top = size.height * 0.5;
    fillGradient(
      dc,
      new Rect(0, top, size.width, size.height - top),
      T.dark.background,
      T.dark.background,
      0,
      0.85,
    );
  }
  return dc.getImage();
}

/** The blurred photo under a frosted layer (privacy on). */
function frostedImage(img, size) {
  const dc = newContext(size);
  dc.drawImageInRect(photoImage(img, size, false), new Rect(0, 0, size.width, size.height));
  dc.setFillColor(color(P.surface, isDark ? 0.6 : 0.65));
  dc.fillRect(new Rect(0, 0, size.width, size.height));
  return dc.getImage();
}

/** Soft gradient for empty states: white to peach in light, dark surface to coral in dark. */
function softImage(size) {
  const dc = newContext(size);
  if (isDark)
    fillGradient(
      dc,
      new Rect(0, 0, size.width, size.height),
      T.dark.surface,
      mix(T.dark.surface, T.coral, 0.45),
    );
  else
    fillGradient(
      dc,
      new Rect(0, 0, size.width, size.height),
      T.light.surface,
      mix(T.light.background, T.peach, 0.35),
    );
  return dc.getImage();
}

/** Coral-to-peach camera circle, optionally with a ring, as in Stitch. */
function cameraCircle(diameter, ring) {
  const pad = ring ? 2 : 0;
  const size = new Size(diameter + pad * 2, diameter + pad * 2);
  const dc = newContext(size);
  if (ring) {
    dc.setFillColor(color(P.surface));
    dc.fillEllipse(new Rect(0, 0, size.width, size.height));
  }
  const r = diameter / 2;
  const cx = pad + r;
  const cy = pad + r;
  for (let y = -r; y < r; y += 0.5) {
    const half = Math.sqrt(Math.max(0, r * r - (y + 0.25) * (y + 0.25)));
    dc.setFillColor(color(mix(T.coral, T.peach, (y + r) / (2 * r))));
    dc.fillRect(new Rect(cx - half, cy + y, half * 2, 0.6));
  }
  drawCameraGlyph(dc, cx, cy, diameter * 0.48, mix(T.coral, T.peach, 0.5));
  return dc.getImage();
}

/**
 * A filled camera in the on-accent colour, as in Stitch. Drawn with shapes because an
 * SF Symbol drawn into an image comes out in Scriptable's default blue and can't be
 * recoloured there. `lensFill` is the colour behind the lens ring.
 */
function drawCameraGlyph(dc, cx, cy, width, lensFill) {
  const w = width;
  const h = w * 0.74;
  const left = cx - w / 2;
  const top = cy - h / 2;
  const ink = color(T.onAccent);

  const shape = (rect, radius) => {
    const p = new Path();
    p.addRoundedRect(rect, radius, radius);
    dc.addPath(p);
    dc.setFillColor(ink);
    dc.fillPath();
  };

  // The bump on top, then the body.
  shape(new Rect(cx - w * 0.18, top, w * 0.36, h * 0.3), h * 0.08);
  shape(new Rect(left, top + h * 0.16, w, h * 0.84), h * 0.2);

  // Lens: a ring of the circle's colour around a dark centre.
  const lensY = top + h * 0.16 + (h * 0.84) / 2;
  const outer = h * 0.29;
  const inner = h * 0.17;
  dc.setFillColor(color(lensFill));
  dc.fillEllipse(new Rect(cx - outer, lensY - outer, outer * 2, outer * 2));
  dc.setFillColor(ink);
  dc.fillEllipse(new Rect(cx - inner, lensY - inner, inner * 2, inner * 2));
}

// ----------------------------------------------------------------------------------
// Pieces laid over the background (real stacks, so text and taps work)
// ----------------------------------------------------------------------------------

function addPill(stack, text, dark) {
  const pill = stack.addStack();
  pill.backgroundColor = dark ? color(T.dark.surface, 0.8) : color(T.light.surface, 0.8);
  pill.cornerRadius = 10;
  pill.setPadding(3, 8, 3, 8);
  const t = pill.addText(text);
  t.font = Font.semiboldSystemFont(12);
  t.textColor = color(dark ? T.dark.onSurface : T.light.onSurface);
  t.lineLimit = 1; // Long names end in "…" (WID-07).
  return pill;
}

function addBadge(stack, count) {
  const label = badgeLabel(count);
  if (!label) return;
  const badge = stack.addStack();
  badge.backgroundColor = color(P.accent);
  badge.cornerRadius = 10;
  badge.setPadding(3, 8, 3, 8);
  const t = badge.addText(label);
  t.font = Font.semiboldSystemFont(12);
  t.textColor = color(T.onAccent);
  t.lineLimit = 1;
}

function addCaption(stack, text, alignRight) {
  const t = stack.addText(text);
  t.font = Font.semiboldRoundedSystemFont(12); // Rounded stands in for Nunito.
  t.textColor = color('#FFFFFF');
  t.lineLimit = 1;
  t.shadowColor = color('#000000', 0.35);
  t.shadowRadius = 3;
  t.shadowOffset = new Point(0, 1);
  if (alignRight) t.rightAlignText();
  return t;
}

/** Lock and "new moment ♥ tap to reveal", centred (privacy on). */
function addLocked(stack) {
  const fg = color(P.onSurface);
  stack.layoutVertically();
  stack.addSpacer();
  const row1 = stack.addStack();
  row1.addSpacer();
  const lock = row1.addImage(SFSymbol.named('lock.fill').image);
  lock.imageSize = new Size(18, 18);
  lock.tintColor = fg;
  row1.addSpacer();
  stack.addSpacer(4);
  const row2 = stack.addStack();
  row2.addSpacer();
  const t = row2.addText('new moment ♥ tap to reveal');
  t.font = Font.semiboldSystemFont(12);
  t.textColor = fg;
  t.centerAlignText();
  t.lineLimit = 2;
  row2.addSpacer();
  stack.addSpacer();
}

/** A centred line on the soft gradient: empty, revoked, offline. */
function messageWidget(size, text, url, withCamera) {
  const w = new ListWidget();
  w.setPadding(12, 12, 12, 12);
  w.backgroundImage = softImage(size);
  w.url = url;
  w.addSpacer();
  if (withCamera) {
    const row = w.addStack();
    row.addSpacer();
    const cam = row.addImage(cameraCircle(40, false));
    cam.imageSize = new Size(40, 40);
    row.addSpacer();
    w.addSpacer(8);
  }
  const row = w.addStack();
  row.addSpacer();
  const t = row.addText(text);
  t.font = Font.mediumSystemFont(13);
  t.textColor = color(P.onSurface);
  t.centerAlignText();
  t.lineLimit = 2;
  row.addSpacer();
  w.addSpacer();
  return w;
}

// ----------------------------------------------------------------------------------
// Layouts (Architecture 8.2)
// ----------------------------------------------------------------------------------

const VIEW_URL = APP_URL + '/view';
const CAMERA_URL = APP_URL + '/camera';

/**
 * Small: the latest photo, either way. One tap area, which opens the viewer; its
 * camera button is one more tap (Architecture 8.4, WID-12).
 */
function smallWidget(feed, fromCache) {
  const size = widgetSize('small');
  if (feed.state !== 'photo') {
    // Empty: the camera circle is the camera button, so the tap opens the camera.
    return messageWidget(size, 'no moments yet, send the first one', CAMERA_URL, true);
  }

  const side = feed.latest === 'sent' ? 'sent' : 'received';
  const item = feed[side];
  const img = loadImage(side);
  const w = new ListWidget();
  w.setPadding(8, 8, 8, 8);
  w.url = VIEW_URL;
  w.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000);

  if (feed.privacy) {
    w.backgroundImage = frostedImage(img, size);
    const top = w.addStack();
    top.addSpacer();
    addBadge(top, feed.newCount);
    const middle = w.addStack();
    addLocked(middle);
    return w;
  }

  w.backgroundImage = photoImage(img, size, true);
  const top = w.addStack();
  top.addSpacer();
  addBadge(top, feed.newCount);
  w.addSpacer();
  const bottom = w.addStack();
  const label =
    side === 'sent' ? 'sent ✓' : item.senderName + ' · ' + timeLabel(item.sentAt, fromCache);
  addPill(bottom, label, isDark);
  bottom.addSpacer();
  return w;
}

/**
 * Medium: latest received on the left, your last sent on the right, a 2 pt gap, and a
 * camera button over the gap with its own tap area.
 */
function mediumWidget(feed, fromCache) {
  const size = widgetSize('medium');
  if (feed.state !== 'photo') {
    return messageWidget(size, 'no moments yet, send the first one', CAMERA_URL, true);
  }

  const W = size.width;
  const H = size.height;
  const GAP = 2;
  const half = (W - GAP) / 2;
  const CAM = 36;
  const BOTTOM = 48; // The row the camera button sits in.
  const halfSize = new Size(half, H);

  const left = feed.received;
  const right = feed.sent;
  const leftImg = left ? loadImage('received') : null;
  const rightImg = right ? loadImage('sent') : null;

  // Background: both halves, the gap, and the camera circle.
  const dc = newContext(size);
  dc.setFillColor(color(P.surface));
  dc.fillRect(new Rect(0, 0, W, H));
  const draw = (item, img) => {
    if (!item) return softImage(halfSize); // One side empty: soft gradient.
    return feed.privacy ? frostedImage(img, halfSize) : photoImage(img, halfSize, true);
  };
  dc.drawImageInRect(draw(left, leftImg), new Rect(0, 0, half, H));
  dc.drawImageInRect(draw(right, rightImg), new Rect(half + GAP, 0, half, H));
  const cam = cameraCircle(CAM, true);
  dc.drawImageInRect(cam, new Rect((W - CAM - 4) / 2, H - CAM - 4 - 8, CAM + 4, CAM + 4));

  const w = new ListWidget();
  w.setPadding(0, 0, 0, 0);
  w.backgroundImage = dc.getImage();
  w.url = VIEW_URL;
  w.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000);

  const column = w.addStack();
  column.layoutVertically();
  column.size = size;

  // Top: each half opens the viewer; the badge sits top-right of the left photo.
  const top = column.addStack();
  top.size = new Size(W, H - BOTTOM);
  const topLeft = top.addStack();
  topLeft.size = new Size(half, H - BOTTOM);
  topLeft.url = VIEW_URL;
  topLeft.setPadding(8, 8, 0, 8);
  topLeft.layoutVertically();
  if (feed.privacy && left) {
    const badgeRow = topLeft.addStack();
    badgeRow.addSpacer();
    addBadge(badgeRow, feed.newCount);
    const lockArea = topLeft.addStack();
    addLocked(lockArea);
  } else {
    const badgeRow = topLeft.addStack();
    badgeRow.addSpacer();
    addBadge(badgeRow, feed.newCount);
    topLeft.addSpacer();
  }
  top.addSpacer(GAP);
  const topRight = top.addStack();
  topRight.size = new Size(half, H - BOTTOM);
  topRight.url = VIEW_URL;

  // Bottom: captions either side of a 44 pt camera tap area (WID-07, WID-11).
  const bottom = column.addStack();
  bottom.size = new Size(W, BOTTOM);
  bottom.bottomAlignContent();
  const TAP = 44;
  const side = (W - TAP) / 2;

  const bl = bottom.addStack();
  bl.size = new Size(side, BOTTOM);
  bl.url = VIEW_URL;
  bl.setPadding(0, 8, 8, 6);
  bl.bottomAlignContent();
  if (left && left.caption && !feed.privacy) addCaption(bl, left.caption, false);
  else if (left && !feed.privacy)
    addCaption(bl, left.senderName + ' · ' + timeLabel(left.sentAt, fromCache), false);
  bl.addSpacer();

  const camTap = bottom.addStack();
  camTap.size = new Size(TAP, BOTTOM);
  camTap.url = CAMERA_URL;

  const br = bottom.addStack();
  br.size = new Size(side, BOTTOM);
  br.url = VIEW_URL;
  br.setPadding(0, 6, 8, 8);
  br.bottomAlignContent();
  br.addSpacer();
  if (right && right.caption && !feed.privacy) addCaption(br, right.caption, true);
  else if (right && !feed.privacy) addCaption(br, 'sent ✓', true);

  return w;
}

// ----------------------------------------------------------------------------------
// Run
// ----------------------------------------------------------------------------------

const family = config.widgetFamily || 'medium';
const size = widgetSize(family === 'small' ? 'small' : 'medium');
const result = await load();
let widget;

if (result.kind === 'setup' || result.kind === 'revoked') {
  widget = messageWidget(size, 'open Moment to set up again', APP_URL + '/settings', false);
} else if (result.kind === 'offline') {
  widget = messageWidget(size, 'open Moment to load your moments', APP_URL, false);
  widget.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000);
} else if (family === 'small') {
  widget = smallWidget(result.feed, result.fromCache);
} else {
  widget = mediumWidget(result.feed, result.fromCache);
}

if (config.runsInWidget) {
  Script.setWidget(widget);
} else if (family === 'small') {
  await widget.presentSmall();
} else {
  await widget.presentMedium();
}
Script.complete();
