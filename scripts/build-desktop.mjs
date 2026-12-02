// Builds the Windows app into dist/desktop: the page (app/), the window code (main.js) and
// the bridge between them (preload.cjs). Run by `npm run desktop` and `npm run dist:desktop`.
import { rmSync } from "node:fs";
import { build } from "vite";

const out = "dist/desktop";
rmSync(out, { recursive: true, force: true });

// The page may only load its own files, and never talks to the network itself: Talk goes
// through the desktop side, which adds the API key.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const desktopPolicy = {
  name: "desktop-content-security-policy",
  transformIndexHtml: (html) =>
    html.replace(
      "<head>",
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`,
    ),
};

await build({
  base: "./",
  logLevel: "warn",
  plugins: [desktopPolicy],
  build: { outDir: `${out}/app`, emptyOutDir: true },
});

/** The Node side is bundled into single files, so the installer needs no node_modules. */
async function buildNodeFile(entry, fileName, format) {
  await build({
    configFile: false,
    publicDir: false,
    logLevel: "warn",
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      outDir: out,
      emptyOutDir: false,
      rollupOptions: { external: ["electron"], output: { format, entryFileNames: fileName } },
    },
  });
}

await buildNodeFile("electron/main.ts", "main.js", "es");
await buildNodeFile("electron/preload.ts", "preload.cjs", "cjs");
console.log(`Built the Windows app into ${out}`);
