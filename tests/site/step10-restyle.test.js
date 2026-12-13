const fs = require("fs");
const path = require("path");
const { checkLinks } = require("./helpers/linkcheck.js");

// Test: paye-calculator.html restyling
const html = fs.readFileSync("content/tools/paye-calculator.html", "utf8");
const css = fs.readFileSync("content/tools/css/paye-calculator.css", "utf8");

// 1. At least 5 elements with class pc-card
const pcCardMatches = html.match(/class="[^"]*pc-card[^"]*"/g) || [];
if (pcCardMatches.length < 5) {
    throw new Error(`Expected at least 5 pc-card elements, found ${pcCardMatches.length}`);
}
console.log(`  Found ${pcCardMatches.length} pc-card elements`);

// 2. Breadcrumb has four items with correct hrefs (Home > Content > Tools > PAYE Calculator)
if (!html.includes('class="pc-crumbs"')) {
    throw new Error("Missing pc-crumbs breadcrumb");
}
if (!html.includes('href="../../index.html"') || !html.match(/Home.*Content.*Tools.*PAYE calculator/s)) {
    throw new Error("Breadcrumb missing correct items");
}
console.log("  Breadcrumb has four items with correct structure");

// 3. CSS defines --pc-card-shadow-rest with exact value and .pc-card uses it
const shadowRestValue = "0 2px 6px rgba(13, 33, 55, 0.10), 0 22px 40px -14px rgba(13, 33, 55, 0.40)";
if (!css.includes("--pc-card-shadow-rest: " + shadowRestValue)) {
    throw new Error("CSS missing --pc-card-shadow-rest with exact value");
}
if (!css.includes(".pc-card") || !css.match(/\.pc-card\s*\{[^}]*box-shadow\s*:\s*var\(--pc-card-shadow-rest\)/)) {
    throw new Error(".pc-card does not use var(--pc-card-shadow-rest)");
}
console.log("  CSS defines --pc-card-shadow-rest and .pc-card uses it");

// 4. CSS has no position: sticky on .pc-form
if (css.includes(".pc-form") && css.includes("position: sticky")) {
    throw new Error("CSS still has position: sticky on .pc-form");
}
console.log("  CSS has no position: sticky on .pc-form");

// 5. Radio inputs with value gross and net still exist
if (!html.includes('value="gross"') || !html.includes('value="net"')) {
    throw new Error("Radio inputs for gross/net missing");
}
console.log("  Radio inputs for gross and net exist");

// 6. BreadcrumbList JSON-LD parses with 4 items
const breadcrumbJsonLdMatch = html.match(/<script type="application\/ld\+json">\s*\{\s*"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"BreadcrumbList"/);
if (!breadcrumbJsonLdMatch) {
    throw new Error("BreadcrumbList JSON-LD not found");
}
// Extract and parse the full JSON-LD
const jsonLdScriptMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
let foundBreadcrumb = false;
for (const script of jsonLdScriptMatch || []) {
    const content = script.replace(/<\/?script[^>]*>/g, "").trim();
    try {
        const parsed = JSON.parse(content);
        if (parsed["@type"] === "BreadcrumbList" && Array.isArray(parsed.itemListElement) && parsed.itemListElement.length === 4) {
            foundBreadcrumb = true;
            break;
        }
    } catch (e) {
        // Not valid JSON, skip
    }
}
if (!foundBreadcrumb) {
    throw new Error("BreadcrumbList JSON-LD not valid or missing 4 items");
}
console.log("  BreadcrumbList JSON-LD parses with 4 items");

// 7. Help card has links to contact.html and payroll article
if (!html.includes('href="../../contact.html"') || !html.includes('href="../../content/insights/payroll-tax-services-kenya.html"')) {
    throw new Error("Help card missing required links");
}
console.log("  Help card has links to contact.html and payroll article");

// 8. Linkcheck returns no broken links for paye-calculator.html
const repoRoot = path.resolve(".");
const broken = checkLinks("content/tools/paye-calculator.html", repoRoot);
if (broken.length > 0) {
    console.error("Broken links:", JSON.stringify(broken, null, 2));
    throw new Error(`Found ${broken.length} broken links`);
}
console.log("  Linkcheck passes");

console.log("Step 10 restyle test passed.");