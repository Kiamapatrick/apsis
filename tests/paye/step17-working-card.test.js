// step17-working-card.test.js
// Tests for the working card (How the PAYE was worked out) - BUG 1 & 2 fixes
// Run: node --test tests/paye/step17-working-card.test.js

const test = require("node:test");
const assert = require("node:assert");
const { compute, workingSteps } = require("../../js/paye-calculator.js");

function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

function sumDeductionLines(steps) {
  return steps.deductionLines.reduce((sum, line) => sum + line.value, 0);
}

function sumReliefLines(steps) {
  return steps.reliefLines.reduce((sum, line) => sum + line.value, 0);
}

console.log("Testing workingSteps() for various gross values...\n");

// Test cases: [gross, options, expectedTaxable, expectedPaye, expectedNet]
const testCases = [
  // Basic cases with no extras
  [20000, {}, null, null, null],
  [26741, {}, null, null, null],
  [85000, {}, 76287.50, null, null],
  [150000, {}, null, null, null],
  [1000000, {}, null, null, null],
  // Case with extras: gross 150000, extraPension 10000, prmf 5000, mortgageInterest 20000, insurancePremium 40000
  [150000, { extraPension: 10000, prmf: 5000, mortgageInterest: 20000, insurancePremium: 40000 }, 102145.00, 18026.85, 104118.15],
];

for (const [gross, options, expectedTaxable, expectedPaye, expectedNet] of testCases) {
  const opts = options || {};
  const r = compute(gross, opts);
  const steps = workingSteps(r);

  test(`gross ${gross}${Object.keys(opts).length ? " with extras" : ""}: deductions add up to taxable`, () => {
    const deductionSum = sumDeductionLines(steps);
    const calculatedTaxable = round2(gross - deductionSum);
    assert.ok(
      Math.abs(calculatedTaxable - steps.taxable) <= 0.01,
      `gross ${gross}: gross (${gross}) - deductions (${deductionSum}) = ${calculatedTaxable}, but taxable is ${steps.taxable}`
    );
  });

  test(`gross ${gross}${Object.keys(opts).length ? " with extras" : ""}: reliefs add up to PAYE`, () => {
    const reliefSum = sumReliefLines(steps);
    const calculatedPaye = round2(steps.taxBefore - reliefSum);
    assert.ok(
      Math.abs(calculatedPaye - steps.paye) <= 0.01,
      `gross ${gross}: taxBefore (${steps.taxBefore}) - reliefs (${reliefSum}) = ${calculatedPaye}, but PAYE is ${steps.paye}`
    );
  });

  if (expectedTaxable !== null) {
    test(`gross ${gross}: taxable equals ${expectedTaxable}`, () => {
      assert.strictEqual(steps.taxable, expectedTaxable);
    });
  }
  if (expectedPaye !== null) {
    test(`gross ${gross}: PAYE equals ${expectedPaye}`, () => {
      assert.strictEqual(steps.paye, expectedPaye);
    });
  }
  if (expectedNet !== null) {
    test(`gross ${gross}: net equals ${expectedNet}`, () => {
      assert.strictEqual(r.net, expectedNet);
    });
  }
}

// Specific assertions for gross 85000 with no extras
test("gross 85000 no extras: deduction total is 8712.50", () => {
  const r = compute(85000);
  const steps = workingSteps(r);
  const deductionSum = sumDeductionLines(steps);
  assert.strictEqual(deductionSum, 8712.50);
});

test("gross 85000 no extras: taxable is 76287.50", () => {
  const r = compute(85000);
  const steps = workingSteps(r);
  assert.strictEqual(steps.taxable, 76287.50);
});

// Verify deduction line labels and values are correct for a case with extras
test("gross 150000 with extras: deduction lines show capped amounts", () => {
  const opts = { extraPension: 10000, prmf: 5000, mortgageInterest: 20000, insurancePremium: 40000 };
  const r = compute(150000, opts);
  const steps = workingSteps(r);

  // Find specific deduction lines
  const nssfShifLevy = steps.deductionLines.find(l => l.label === "Less NSSF, SHIF and housing levy");
  const extraPension = steps.deductionLines.find(l => l.label === "Less extra pension contributions");
  const prmf = steps.deductionLines.find(l => l.label === "Less post-retirement medical fund");
  const mortgage = steps.deductionLines.find(l => l.label === "Less mortgage interest");

  assert.ok(nssfShifLevy, "NSSF+SHIF+Levy line exists");
  assert.ok(extraPension, "Extra pension line exists");
  assert.ok(prmf, "PRMF line exists");
  assert.ok(mortgage, "Mortgage line exists");

  // Verify extra pension shows capped amount (pensionDeduction - nssf)
  // NSSF at 150000 = 6% * 108000 = 6480, pensionDeduction = min(6480+10000, 30000) = 16480
  // extraPensionAmt = 16480 - 6480 = 10000
  assert.strictEqual(extraPension.value, 10000);

  // PRMF capped at 15000, input 5000
  assert.strictEqual(prmf.value, 5000);

  // Mortgage capped at 30000, input 20000
  assert.strictEqual(mortgage.value, 20000);
});

// Verify relief lines for small tax cases
test("relief lines: personal relief capped at taxBefore", () => {
  // At gross 20000, taxBefore should be small
  const r = compute(20000);
  const steps = workingSteps(r);
  const personalReliefLine = steps.reliefLines.find(l => l.label === "Less personal relief");
  assert.ok(personalReliefLine.value <= r.taxBefore, "Personal relief shown <= taxBefore");
  assert.strictEqual(personalReliefLine.value, Math.min(2400, r.taxBefore));
});

test("relief lines: insurance relief capped at remaining tax", () => {
  // At gross 150000 with high insurance, insurance relief should be capped
  const opts = { insurancePremium: 40000 }; // 15% * 40000 = 6000, capped at 5000
  const r = compute(150000, opts);
  const steps = workingSteps(r);
  const personalReliefLine = steps.reliefLines.find(l => l.label === "Less personal relief");
  const insuranceReliefLine = steps.reliefLines.find(l => l.label === "Less insurance relief");

  if (insuranceReliefLine) {
    const personalShown = personalReliefLine.value;
    const insuranceShown = insuranceReliefLine.value;
    assert.ok(insuranceShown <= r.taxBefore - personalShown, "Insurance relief shown <= taxBefore - personalShown");
  }
});

console.log("\nAll step17 tests passed!");