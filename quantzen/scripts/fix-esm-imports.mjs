#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";

const targets = process.argv.slice(2);

if (targets.length === 0) {
  console.error("Usage: node scripts/fix-esm-imports.mjs <dir> [dir...]");
  process.exit(1);
}

const jsExtPattern = /\.[a-z0-9]+$/i;

function normalizeSpecifier(specifier) {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) {
    return specifier;
  }
  if (specifier.endsWith("/")) {
    return `${specifier}index.js`;
  }
  if (jsExtPattern.test(specifier)) {
    return specifier;
  }
  return `${specifier}.js`;
}

function rewriteImports(source) {
  let out = source;

  out = out.replace(/(from\s+["'])(\.{1,2}\/[^"']+)(["'])/g, (full, prefix, specifier, suffix) => {
    return `${prefix}${normalizeSpecifier(specifier)}${suffix}`;
  });

  out = out.replace(/(import\(\s*["'])(\.{1,2}\/[^"']+)(["']\s*\))/g, (full, prefix, specifier, suffix) => {
    return `${prefix}${normalizeSpecifier(specifier)}${suffix}`;
  });

  return out;
}

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
      continue;
    }
    if (entry.isFile() && fullPath.endsWith(".js")) {
      files.push(fullPath);
    }
  }
  return files;
}

for (const target of targets) {
  const files = await walk(target);
  for (const file of files) {
    const source = await fs.readFile(file, "utf8");
    const next = rewriteImports(source);
    if (next !== source) {
      await fs.writeFile(file, next, "utf8");
    }
  }
}
