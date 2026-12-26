import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const htmlFiles = fs.readdirSync(root).filter(name => name.endsWith(".html"));
let failed = false;
const languageKey = "jinna-farms-language";

for (const file of htmlFiles) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let inlineIndex = 0;
  let pageFailed = false;
  if (!/<html\\b[^>]*lang=["']ta["']/i.test(source)) {
    failed = true;
    pageFailed = true;
    console.error(`FAIL ${file}: document must default to Tamil (lang="ta").`);
  }
  if (!source.includes(languageKey)) {
    failed = true;
    pageFailed = true;
    console.error(`FAIL ${file}: missing persistent site language preference key.`);
  }
  for (const match of scripts) {
    if (/\bsrc\s*=/.test(match[1])) continue;
    const code = match[2].trim();
    if (!code) continue;
    inlineIndex += 1;
    const tempFile = path.join(os.tmpdir(), `jinna-${path.basename(file)}-${inlineIndex}.js`);
    fs.writeFileSync(tempFile, code);
    const result = spawnSync(process.execPath, ["--check", tempFile], { encoding: "utf8" });
    fs.rmSync(tempFile, { force: true });
    if (result.status !== 0) {
      failed = true;
      pageFailed = true;
      console.error(`FAIL ${file} inline script ${inlineIndex}:`);
      console.error((result.stderr || result.stdout || "Unknown syntax error").trim());
    }
  }
  if (!pageFailed) console.log(`OK ${file} (Tamil default + inline JavaScript)`);
}

if (failed) process.exit(1);
console.log(`Validated inline JavaScript in ${htmlFiles.length} HTML pages.`);
