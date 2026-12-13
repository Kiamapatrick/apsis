const fs = require("fs");
const path = require("path");
const { checkLinks } = require("./helpers/linkcheck.js");

// Find all HTML files
function findHtmlFiles(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const files = [];
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...findHtmlFiles(fullPath));
        } else if (entry.name.endsWith(".html")) {
            files.push(fullPath);
        }
    }
    return files;
}

const repoRoot = path.resolve(".");
const htmlFiles = findHtmlFiles(repoRoot);
const navFiles = htmlFiles.filter(f => fs.readFileSync(f, "utf8").includes('id="mainNav"'));

console.log(`Checking ${navFiles.length} files with navbar...`);

let allPassed = true;
const errors = [];

for (const file of navFiles) {
    const content = fs.readFileSync(file, "utf8");
    const relPath = path.relative(repoRoot, file);
    const relPathNorm = relPath.replace(/\\/g, "/");

    // 1. Assert NO nav contains a Tools link
    const navSection = content.split('id="mainNav"')[1]?.split("</nav>")[0] || "";
    const toolsNavLink = navSection.match(/<li class="nav-item"><a class="nav-link(?: active)?" href="[^"]*">Tools<\/a><\/li>/);
    if (toolsNavLink) {
        errors.push(`${relPath}: Nav still contains a Tools link`);
        allPassed = false;
    }

    // 2. Check footer Company column Tools link (root-absolute) - only for pages that have it
    const companySection = content.split('aria-label="Company"')[1]?.split("</nav>")[0] || "";
    const toolsFooterLink = companySection.match(/<li><a href="\/content\/tools\/">Tools<\/a><\/li>/);
    const hasToolsInFooter = companySection.includes('/content/tools/');
    if (hasToolsInFooter && !toolsFooterLink) {
        errors.push(`${relPath}: Missing footer Company column Tools link`);
        allPassed = false;
    }

    // 3. Check footer Services column PAYE Calculator link (root-absolute) - only for pages that have it
    const servicesSection = content.split('aria-label="Services"')[1]?.split("</nav>")[0] || "";
    const payeFooterLink = servicesSection.match(/<li><a href="\/content\/tools\/paye-calculator\.html">PAYE Calculator<\/a><\/li>/);
    const hasPayeInFooter = servicesSection.includes('/content/tools/paye-calculator.html');
    if (hasPayeInFooter && !payeFooterLink) {
        errors.push(`${relPath}: Missing footer Services column PAYE Calculator link`);
        allPassed = false;
    }

    // 4. Linkcheck on footer links only
    const broken = checkLinks(file, repoRoot);
    const footerBroken = broken.filter(b => {
        const href = b.original;
        return href === "/content/tools/" || href === "/content/tools/paye-calculator.html";
    });
    if (footerBroken.length > 0) {
        errors.push(`${relPath}: Broken footer links: ${JSON.stringify(footerBroken)}`);
        allPassed = false;
    }
}

if (!allPassed) {
    console.error("FAILED:");
    for (const e of errors) {
        console.error("  " + e);
    }
    throw new Error("Navbar/footer link checks failed");
}

console.log("Step 12 nav-footer test passed.");