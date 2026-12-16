// Turns widget/moment-widget.js into a string the app can fill in and copy
// (Settings → Widget → "Copy widget script"). Run after editing the widget:
//
//   npm run widget:build
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'widget', 'moment-widget.js'), 'utf8').replace(
  /\r\n/g,
  '\n',
);

for (const placeholder of ['__TOKEN__', '__FEED_URL__', '__APP_URL__']) {
  if (!source.includes(`'${placeholder}'`)) {
    throw new Error(`widget/moment-widget.js is missing the ${placeholder} placeholder`);
  }
}

const out = `// Generated from widget/moment-widget.js by \`npm run widget:build\`. Don't edit by hand.

export const WIDGET_SCRIPT_TEMPLATE = ${JSON.stringify(source)};
`;

writeFileSync(join(root, 'src', 'features', 'widget', 'script-template.ts'), out);
console.log('wrote src/features/widget/script-template.ts');
