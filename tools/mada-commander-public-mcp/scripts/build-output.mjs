#!/usr/bin/env node
import {previewLinks} from "../lib/preview-links.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAgentPackage } from "./build-agent-package.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = path.join(ROOT, "public");
const PAGES = ["index.html", "privacy.html", "support.html", "terms.html"];

await fs.mkdir(OUTPUT, { recursive: true });
const diagnostic = path.join(OUTPUT, "cloud-check.html");
if (process.env.VERCEL_ENV === "preview") {
  await fs.copyFile(path.join(ROOT, "cloud-check.html"), diagnostic);
} else {
  await fs.rm(diagnostic, {force:true});
}
for (const page of PAGES) {
  const source = await fs.readFile(path.join(ROOT, page), "utf8");
  await fs.writeFile(path.join(OUTPUT, page), previewLinks(source));
}
console.log(`Prepared ${PAGES.length} public HTML pages for the Vercel output directory.`);

const release = await buildAgentPackage();
console.log("Prepared public agent release", JSON.stringify(release));
