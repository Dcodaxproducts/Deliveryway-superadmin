#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = process.cwd();
const localeFiles = ["messages/en.json", "messages/de.json"];
const allowlistPath = "scripts/localization-allowlist.json";
const allowlist = JSON.parse(fs.readFileSync(path.join(root, allowlistPath), "utf8"));
const allowed = new Set(allowlist.entries.map((entry) => entry.text));
const findings = [];

const flatten = (value, prefix = "", output = {}) => {
  for (const [key, child] of Object.entries(value)) {
    const fullKey = prefix ? prefix + "." + key : key;
    if (child && typeof child === "object" && !Array.isArray(child)) flatten(child, fullKey, output);
    else output[fullKey] = child;
  }
  return output;
};
const placeholders = (message) => new Set([...String(message).matchAll(/\{([A-Za-z][A-Za-z0-9_]*)s*(?:,|})/g)].map((match) => match[1]));
const locales = Object.fromEntries(localeFiles.map((file) => [file, flatten(JSON.parse(fs.readFileSync(path.join(root, file), "utf8")))]));
const [enFile, deFile] = localeFiles;
const enKeys = new Set(Object.keys(locales[enFile]));
const deKeys = new Set(Object.keys(locales[deFile]));
for (const key of [...enKeys].filter((key) => !deKeys.has(key))) findings.push(
  "locale parity: missing German key " + key,
);
for (const key of [...deKeys].filter((key) => !enKeys.has(key))) findings.push(
  "locale parity: missing English key " + key,
);
for (const key of [...enKeys].filter((key) => deKeys.has(key))) {
  const enVars = [...placeholders(locales[enFile][key])].sort().join(",");
  const deVars = [...placeholders(locales[deFile][key])].sort().join(",");
  if (enVars !== deVars) findings.push("ICU parity: " + key + " EN={" + enVars + "} DE={" + deVars + "}");
}

const roots = ["app", "components", "hooks"];
const files = [];
const walk = (directory) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolute);
    else if (/\.(?:ts|tsx)$/.test(entry.name)) files.push(absolute);
  }
};
for (const sourceRoot of roots) walk(path.join(root, sourceRoot));
const userFacingAttributes = new Set(["alt", "aria-label", "aria-description", "placeholder", "title"]);
const userFacingProperties = new Set(["label", "title", "description", "message", "placeholder", "emptyText", "errorMessage", "successMessage"]);
const normalize = (text) => text.replace(/\s+/g, " ").trim();
const isNaturalLanguage = (text) => /[A-Za-zÄÖÜäöüß]/.test(text) && !allowed.has(text);
const report = (source, node, kind, raw) => {
  const text = normalize(raw);
  if (!text || !isNaturalLanguage(text)) return;
  const position = source.getLineAndCharacterOfPosition(node.getStart(source));
  findings.push(path.relative(root, source.fileName) + ":" + (position.line + 1) + ":" + (position.character + 1) + " " + kind + ': "' + text + '"');
};
const literalText = (node) => ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : null;
for (const file of files) {
  const sourceText = fs.readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node) => {
    if (ts.isJsxText(node)) report(source, node, "visible JSX text", node.getText(source));
    if (ts.isJsxAttribute(node) && userFacingAttributes.has(node.name.getText(source)) && node.initializer) {
      if (ts.isStringLiteral(node.initializer)) report(source, node, "user-facing attribute", node.initializer.text);
      if (ts.isJsxExpression(node.initializer) && node.initializer.expression) {
        const text = literalText(node.initializer.expression);
        if (text !== null) report(source, node, "user-facing attribute", text);
        if (ts.isConditionalExpression(node.initializer.expression)) {
          const whenTrue = literalText(node.initializer.expression.whenTrue);
          const whenFalse = literalText(node.initializer.expression.whenFalse);
          if (whenTrue !== null) report(source, node.initializer.expression.whenTrue, "user-facing conditional attribute", whenTrue);
          if (whenFalse !== null) report(source, node.initializer.expression.whenFalse, "user-facing conditional attribute", whenFalse);
        }
      }
    }
    if (ts.isJsxExpression(node) && node.expression) {
      const text = literalText(node.expression);
      if (text !== null) report(source, node, "visible JSX expression", text);
      if (
        ts.isConditionalExpression(node.expression) &&
        !ts.isJsxAttribute(node.parent)
      ) {
        const whenTrue = literalText(node.expression.whenTrue);
        const whenFalse = literalText(node.expression.whenFalse);
        if (whenTrue !== null) report(source, node.expression.whenTrue, "visible conditional text", whenTrue);
        if (whenFalse !== null) report(source, node.expression.whenFalse, "visible conditional text", whenFalse);
      }
    }
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText(source).replace(/["']/g, "");
      if (userFacingProperties.has(name)) {
        const text = literalText(node.initializer);
        if (text !== null) report(source, node, "user-facing property", text);
      }
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "message") {
      const expression = node.getText(source);
      if (/response|\.data/.test(expression) && !ts.isTypeNode(node.parent)) {
        const position = source.getLineAndCharacterOfPosition(node.getStart(source));
        findings.push(path.relative(root, source.fileName) + ":" + (position.line + 1) + ":" + (position.character + 1) + " raw API message rendering is forbidden");
      }
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source);
      if (/^(?:toast|toast\.(?:success|error|info|warning|message))$/.test(callee) && node.arguments[0]) {
        const text = literalText(node.arguments[0]);
        if (text !== null) report(source, node, "toast text", text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

if (findings.length) {
  console.error("Localization regression check failed (" + findings.length + "):\n" + findings.map((item) => "- " + item).join("\n"));
  process.exit(1);
}
console.log("Localization checks passed: EN/DE key + ICU parity and no unallowlisted AST-visible text.");
