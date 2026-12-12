const fs = require("fs");

const html = fs.readFileSync("paye-calculator.html", "utf8");
const js = fs.readFileSync("js/paye-calculator.js", "utf8");
const css = fs.readFileSync("css/paye-calculator.css", "utf8");

// 1. HTML has <main class="pc" ...>
if (!/<main\b[^>]*class="[^"]*\bpc\b[^"]*"/.test(html)) {
  throw new Error('HTML missing <main class="pc"> element');
}

// 2. JS sets data-state to "results" and "empty"
if (!js.includes('setAttribute("data-state", "results")')) {
  throw new Error('JS missing setAttribute("data-state", "results")');
}
if (!js.includes('setAttribute("data-state", "empty")')) {
  throw new Error('JS missing setAttribute("data-state", "empty")');
}

// 3. CSS hides .pc-output-stack for data-state="empty"
if (!/\[data-state="empty"\]\s+\.pc-output-stack\s*\{[\s\S]*?display:\s*none\s*;/.test(css)) {
  throw new Error('CSS missing [data-state="empty"] .pc-output-stack { display: none; }');
}

console.log("All Step 18 state tests passed.");

