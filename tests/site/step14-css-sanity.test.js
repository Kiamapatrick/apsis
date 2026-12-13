const fs = require("fs");

function checkBraces(css, filename) {
    let depth = 0;
    const errors = [];
    for (let i = 0; i < css.length; i++) {
        if (css[i] === "{") depth++;
        else if (css[i] === "}") depth--;
        if (depth < 0) {
            errors.push(`Unmatched } at position ${i}`);
            break;
        }
    }
    if (depth !== 0) {
        errors.push(`Unbalanced braces: ${depth} unclosed {`);
    }
    return errors;
}

// Test (a): braces are balanced in css/tools.css and css/paye-calculator.css
const toolsCss = fs.readFileSync("content/tools/css/tools.css", "utf8");
const payeCss = fs.readFileSync("content/tools/css/paye-calculator.css", "utf8");

const toolsBraceErrors = checkBraces(toolsCss, "tools.css");
if (toolsBraceErrors.length > 0) {
    throw new Error(`content/tools/css/tools.css: ${toolsBraceErrors.join(", ")}`);
}
console.log("  content/tools/css/tools.css: braces balanced");

const payeBraceErrors = checkBraces(payeCss, "paye-calculator.css");
if (payeBraceErrors.length > 0) {
    throw new Error(`content/tools/css/paye-calculator.css: ${payeBraceErrors.join(", ")}`);
}
console.log("  content/tools/css/paye-calculator.css: braces balanced");

// Test (b): content/tools/css/tools.css contains no content: attr( and no pseudo-element content with letters
if (toolsCss.includes("content: attr(")) {
    throw new Error("content/tools/css/tools.css contains content: attr(");
}
console.log("  content/tools/css/tools.css: no content: attr(");

// Check for pseudo-element content with letters (not just empty string "")
const contentMatches = toolsCss.match(/content:\s*["']([^"']*)["']/g) || [];
for (const match of contentMatches) {
    if (match.includes("content:") && !match.includes('content: ""') && !match.includes("content: ''")) {
        throw new Error(`content/tools/css/tools.css has pseudo-element content with text: ${match}`);
    }
}
console.log("  content/tools/css/tools.css: no pseudo-element content with letters");

// Test (c): content/tools/index.html has anchor with text "Open the calculator" and href paye-calculator.html
const html = fs.readFileSync("content/tools/index.html", "utf8");
if (!html.includes('href="paye-calculator.html"')) {
    throw new Error("content/tools/index.html missing href=\"paye-calculator.html\"");
}
if (!html.includes("Open the calculator")) {
    throw new Error("content/tools/index.html missing text \"Open the calculator\"");
}
if (!html.includes('href="../../contact.html"')) {
    throw new Error("content/tools/index.html missing href=\"../../contact.html\"");
}
if (!html.includes("Contact APSIS")) {
    throw new Error("content/tools/index.html missing text \"Contact APSIS\"");
}
console.log("  content/tools/index.html: has correct anchors with correct text and hrefs");

// Test (d): .pc-notes has padding in the CSS (main block, not media query)
// Find all .pc-notes blocks and check the main one (not in @media)
const pcNotesBlocks = [...payeCss.matchAll(/\.pc-notes\s*\{[\s\S]*?\}/g)];
if (pcNotesBlocks.length === 0) {
    throw new Error("content/tools/css/paye-calculator.css: .pc-notes rule not found");
}
// Find the main block (not inside @media) - it should have padding
let foundMainBlock = false;
for (const match of pcNotesBlocks) {
    const block = match[0];
    if (block.includes("padding:")) {
        foundMainBlock = true;
        break;
    }
}
if (!foundMainBlock) {
    throw new Error("content/tools/css/paye-calculator.css: .pc-notes main block missing padding");
}
console.log("  content/tools/css/paye-calculator.css: .pc-notes main block has padding");

console.log("Step 14 CSS sanity test passed.");