// Turns the claude.ai build (dist/artifact/index.html) into the page claude.ai publishes:
// claude.ai adds its own <html>, <head> and <body>, so the page is just the title, the
// app's stylesheet and script, and the body's content. Run by `npm run build:artifact`.
import { readFileSync, writeFileSync } from "node:fs";

const dir = "dist/artifact";
const html = readFileSync(`${dir}/index.html`, "utf8");

const pick = (pattern, what) => {
  const match = pattern.exec(html);
  if (!match) throw new Error(`Could not find the ${what} in ${dir}/index.html`);
  return match[0];
};

const title = pick(/<title>[^<]*<\/title>/, "title");
const icon = pick(/<link rel="icon"[^>]*>/, "icon link");
const script = pick(/<script type="module"[^>]*><\/script>/, "app script");
const styles = pick(/<link rel="stylesheet"[^>]*>/, "stylesheet");
const body = pick(/<body>[\s\S]*<\/body>/, "body")
  .replace(/^<body>/, "")
  .replace(/<\/body>$/, "");

writeFileSync(
  `${dir}/got-your-six.html`,
  [title, icon, styles, script, body.trim(), ""].join("\n"),
);
console.log(`Wrote ${dir}/got-your-six.html`);
