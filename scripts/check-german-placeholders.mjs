#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const scanRoots = ["app", "components", "constants", "messages", "validations"];
const extensions = new Set([".js", ".jsx", ".mjs", ".ts", ".tsx", ".json", ".txt"]);
const files = [];

const walk = (relativeDirectory) => {
  const absoluteDirectory = path.join(root, relativeDirectory);
  if (!fs.existsSync(absoluteDirectory)) return;
  for (const entry of fs.readdirSync(absoluteDirectory, { withFileTypes: true })) {
    const relative = path.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) walk(relative);
    else if (extensions.has(path.extname(entry.name))) files.push(relative);
  }
};

for (const scanRoot of scanRoots) walk(scanRoot);

const forbidden = [
  { label: "Pakistan-specific place", pattern: /\b(?:Pakistan|Pakistani|Karachi|Lahore|Islamabad|Rawalpindi|Faisalabad|Multan|Peshawar|Quetta|Sialkot|Gujranwala|Hyderabad|Bahawalpur|Sukkur)\b/i },
  { label: "Pakistan phone prefix", pattern: /(?:^|[^0-9])\+?92[ -]?[0-9]{3,}/ },
  { label: "Pakistan-oriented postal example", pattern: /\b54000\b/ },
  { label: "non-German location example", pattern: /\b(?:Los Angeles(?:, CA)?|New York|San Francisco|Chicago|London|Paris|Sydney|Toronto)\b/i },
  { label: "generic non-German street example", pattern: /\b(?:123 Main Street|Main Street|Baker Street|Elm Street)\b/i },
  { label: "legacy non-German identity example", pattern: /\b(?:John Doe|John|Doe|Laura White|Emilia Johanson|Riverside Hospitality|Riverside Kitchen)\b/i },
  { label: "generic non-German contact example", pattern: /(?:example@gmail\.com|restaurant\.example|yourdomain\.com|owner@brand\.com)/i },
];

const exampleContext = (relative, line) =>
  relative.startsWith("constants/") || /placeholder|example|sample|demo|fixture|mock|hint/i.test(line);

const findings = [];
for (const relative of files.sort()) {
  const lines = fs.readFileSync(path.join(root, relative), "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    if (!exampleContext(relative, line)) return;
    for (const rule of forbidden) {
      if (rule.pattern.test(line)) findings.push(`${relative}:${index + 1} ${rule.label}: ${line.trim()}`);
    }
    if (relative.startsWith("constants/") && /["']-?\$[0-9]/.test(line)) {
      findings.push(`${relative}:${index + 1} non-German currency fixture: ${line.trim()}`);
    }
    if (relative.startsWith("constants/") && /\b(?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12][0-9]|3[01])\/[0-9]{4}\b/.test(line)) {
      findings.push(`${relative}:${index + 1} non-German date fixture: ${line.trim()}`);
    }
  });
}

const selfTestCases = [
  'placeholder="Lahore"',
  'placeholder="54000"',
  'placeholder="+92 300 1234567"',
  "example: Los Angeles, CA",
  'placeholder="123 Main Street"',
];
for (const sample of selfTestCases) {
  if (!forbidden.some((rule) => rule.pattern.test(sample))) findings.push(`scanner self-test failed to reject: ${sample}`);
}

const requiredExamples = [
  ["components/forms/business-owner-form.tsx", 'placeholder="10115"'],
  ["components/forms/business-owner-form.tsx", 'placeholder="+49 30 12345678"'],
  ["components/forms/restaurants-form.tsx", 'placeholder="www.musterrestaurant.de"'],
  ["messages/en.json", '"streetAddressPlaceholder": "Musterstraße 12"'],
  ["messages/de.json", '"countryPlaceholder": "Deutschland"'],
];
for (const [relative, expected] of requiredExamples) {
  const source = fs.readFileSync(path.join(root, relative), "utf8");
  if (!source.includes(expected)) findings.push(`${relative} missing required German-realistic example: ${expected}`);
}

if (findings.length) {
  console.error(`German placeholder regression check failed (${findings.length}):\n${findings.map((item) => `- ${item}`).join("\n")}`);
  process.exit(1);
}

console.log(`German placeholder checks passed: ${files.length} files scanned; prohibited Pakistan-specific and non-German example patterns absent.`);
