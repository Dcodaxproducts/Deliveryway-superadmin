import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readSource = (path) =>
  readFile(new URL("../" + path, import.meta.url), "utf8");

test("weekly payout route owns and renders the manual invoice panel", async () => {
  const route = await readSource("app/(site)/invoicing/weekly-payout/page.tsx");

  assert.match(route, /import \{ WeeklyPayoutInvoicePanel \}/);
  assert.match(route, /<WeeklyPayoutInvoicePanel \/>/);
  assert.match(route, /weeklyPayoutTitle/);
  assert.doesNotMatch(route, /redirect\s*\(/);
});

test("authorized invoicing navigation reaches weekly payout and preserves sibling pages", async () => {
  const [sidebar, permissions, authGuard] = await Promise.all([
    readSource("constants/sidebarItems.ts"),
    readSource("lib/sidebar-permissions.ts"),
    readSource("components/auth-guard.tsx"),
  ]);

  assert.match(sidebar, /permissionAccess: \["reports-payouts", "payment-settings"\]/);
  assert.match(
    sidebar,
    /titleKey: "navigation\.weeklyPayout"[\s\S]*?href: "\/invoicing\/weekly-payout"/,
  );
  assert.match(sidebar, /href: "\/invoicing\/subscriptions"/);
  assert.match(sidebar, /href: "\/invoicing\/generated-history"/);
  assert.match(
    permissions,
    /hasStaffPermission\(user, findPermissionAccessForPath\(pathname\), "read"\)/,
  );
  assert.match(authGuard, /canAccessSuperAdminPanel\(user\)/);
  assert.match(
    authGuard,
    /isStaffUser\(user\) && !canAccessPath\(user, pathname\)/,
  );
});

test("weekly payout navigation and page labels are localized in English and German", async () => {
  const [english, german] = await Promise.all([
    readSource("messages/en.json"),
    readSource("messages/de.json"),
  ]);

  const en = JSON.parse(english);
  const de = JSON.parse(german);

  assert.equal(en.navigation.weeklyPayout, "Weekly Payout");
  assert.equal(de.navigation.weeklyPayout, "Wöchentliche Auszahlung");
  const requiredInvoicingKeys = [
    "weeklyPayoutTitle",
    "weeklyPayoutDescription",
    "weeklyPayoutInvoice",
    "weeklyPayoutInvoiceDescription",
    "selectRestaurant",
    "searchRestaurant",
    "periodFrom",
    "periodTo",
    "invoiceLocale",
    "localeGerman",
    "localeEnglish",
    "emailOverride",
    "emailOverridePlaceholder",
    "previewPayoutInvoice",
    "confirmManualGeneration",
    "generateRestaurantInvoice",
    "downloadPdf",
    "sendEmail",
    "viewInvoiceHistory",
  ];

  for (const key of requiredInvoicingKeys) {
    assert.equal(typeof en.invoicing[key], "string", `missing English ${key}`);
    assert.equal(typeof de.invoicing[key], "string", `missing German ${key}`);
    assert.notEqual(de.invoicing[key], en.invoicing[key], `untranslated German ${key}`);
  }
});

test("manual invoice panel keeps its billing table responsive and omits order history", async () => {
  const panel = await readSource(
    "components/pages/invoicing/weekly-payout-invoice-panel.tsx",
  );

  assert.match(panel, /htmlFor="restaurant-invoice-email"/);
  assert.match(panel, /id="restaurant-invoice-email"/);
  assert.equal(panel.match(/overflow-x-auto/g)?.length, 1);
  assert.doesNotMatch(panel, /min-w-\[760px\]/);
  assert.match(panel, /min-w-\[700px\]/);
  assert.match(panel, /serviceFeeDeductedAmount/);
  assert.doesNotMatch(panel, /visibleLineItems/);
});
