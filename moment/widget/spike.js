// Moment widget spike (Implementation 5.1). Paste into a new Scriptable script, add it
// as a MEDIUM widget and also as a SMALL widget, then check each line below. Write what
// you see into Architecture 8.3/8.4.
//
// 1. Two tap areas (medium): tap the LEFT half, then the RIGHT half. Each should open
//    Safari at a different address (…#left and …#right).
// 2. Small tap: tapping anywhere opens Safari at …#small.
// 3. Dark mode: switch the phone between light and dark. The "mode" line should change
//    (it may only change on the next refresh).
// 4. 600 px image: a 600 px photo should show, not a blank box.
// 5. Refresh: the "drawn" time shows when iOS last refreshed it. Note how often it changes.

const APP_URL = 'https://example.com'; // Replace with your Vercel address.

const w = new ListWidget();
w.setPadding(8, 8, 8, 8);
const dark = Device.isUsingDarkAppearance();
w.backgroundColor = Color.dynamic(new Color('#FAF8F6'), new Color('#0B0B0F'));
w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);

let img = null;
try {
  img = await new Request('https://picsum.photos/600/800').loadImage();
} catch (e) {}

const family = config.widgetFamily || 'medium';
const line = (stack, text) => {
  const t = stack.addText(text);
  t.font = Font.semiboldSystemFont(11);
  t.textColor = Color.dynamic(new Color('#111114'), new Color('#F5F5F7'));
  t.lineLimit = 1;
};

if (family === 'small') {
  w.url = APP_URL + '/#small';
  if (img) w.backgroundImage = img;
  line(w, 'mode: ' + (dark ? 'dark' : 'light'));
  line(w, 'drawn: ' + new Date().toLocaleTimeString());
} else {
  w.url = APP_URL + '/#widget';
  const row = w.addStack();
  const left = row.addStack();
  left.size = new Size(150, 130);
  left.url = APP_URL + '/#left';
  left.layoutVertically();
  if (img) left.backgroundImage = img;
  line(left, 'LEFT');
  line(left, 'mode: ' + (dark ? 'dark' : 'light'));
  row.addSpacer(8);
  const right = row.addStack();
  right.size = new Size(150, 130);
  right.url = APP_URL + '/#right';
  right.layoutVertically();
  right.backgroundColor = new Color('#FF6B6B');
  line(right, 'RIGHT');
  line(right, 'drawn: ' + new Date().toLocaleTimeString());
  line(right, 'image: ' + (img ? 'loaded' : 'failed'));
}

if (config.runsInWidget) Script.setWidget(w);
else if (family === 'small') await w.presentSmall();
else await w.presentMedium();
Script.complete();
