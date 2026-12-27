import test from "node:test";
import assert from "node:assert/strict";
import { calculateInstallment, getDownPaymentBounds, getInstallmentLimits, sendCalc } from "../src/lib/api.js";

test("first payment limits use the marked-up price and match the rounded quote", () => {
  const options = { price: 50_000, term: 3, hasGuarantor: false, hasDown: true };
  const { min, max } = getDownPaymentBounds(options.price, options.term);
  assert.equal(min, 11_450);
  assert.equal(max, 57_200);
  const initial = calculateInstallment(options);
  assert.equal(initial.downPayment, min);
  assert.equal(initial.monthlyPayment, 15_250);
  assert.equal(initial.total, 57_200);
  const custom = calculateInstallment({ ...options, downPayment: 13_101 });
  assert.equal(custom.downPayment, 13_150);
  assert.equal(custom.total, custom.monthlyPayment * options.term + custom.downPayment);
  assert.equal(calculateInstallment({ ...options, downPayment: max }).monthlyPayment, 0);
});

test("the home page and full calculator show the same payments for a purchase with a guarantor", async () => {
  const limits = getInstallmentLimits(true, false);
  const cases = [
    { price: 5_000, term: 3, monthlyPayment: 2_000 },
    { price: 50_000, term: 6, monthlyPayment: 10_750 },
    { price: limits.maxPrice, term: limits.maxTerm, monthlyPayment: 14_800 },
  ];

  for (const { price, term, monthlyPayment } of cases) {
    const input = { price, term, hasGuarantor: true, hasDown: false };
    const preview = calculateInstallment(input);
    assert.equal(preview.monthlyPayment, monthlyPayment);
    assert.equal(preview.total, monthlyPayment * term);
    assert.deepEqual(preview, await sendCalc({ ...input, downPercent: 0, downPayment: 0 }));
  }
});

test("the no-down-payment example respects its own purchase and term limits", () => {
  const option = { hasGuarantor: true, hasDown: false };
  const { maxPrice, maxTerm } = getInstallmentLimits(true, false);
  assert.throws(() => calculateInstallment({ ...option, price: maxPrice + 1, term: 3 }), /сумма/);
  assert.throws(() => calculateInstallment({ ...option, price: 50_000, term: maxTerm + 1 }), /срок/);
});
