import assert from "node:assert/strict";
import test from "node:test";
import { clientSummary, contractStatus, paymentStatus } from "../src/lib/clientSummary.js";

const summary = { total_paid: "41666.67", total_remaining: "208333.33" };
const today = "2026-12-18";

test("the schedule and the next payment use the same calendar day in Moscow", () => {
  const payment = { due_date: "2026-12-17T22:30:00Z", expected_amount: 900, paid_amount: 350 };
  assert.equal(paymentStatus(payment, today), "today");
  assert.equal(contractStatus([payment], today), "today");
  const result = clientSummary({ summary, installments: [{ payments: [payment] }] }, today);
  assert.deepEqual(result.next, { date: today, amount: 550 });
});

test("contract status prioritises overdue balances and does not invent a missing due date", () => {
  const late = { due_date: "2026-12-16" };
  const due = { due_date: today };
  const later = { due_date: "2027-01-16" };
  const paid = { ...late, is_paid: true };
  assert.equal(contractStatus([late, due, later], today), "overdue");
  assert.equal(contractStatus([paid, due, later], today), "today");
  assert.equal(contractStatus([paid, later], today), "upcoming");
  assert.equal(contractStatus([paid], today), "paid");
  assert.equal(contractStatus([], today), "unknown");
  assert.equal(paymentStatus({ due_date: null }, today), "unknown");
});

test("groups today's balances across contracts and excludes overdue and paid amounts", () => {
  const result = clientSummary({ summary, installments: [
    { installment_number: "001", payments: [
      { due_date: "2027-01-25", expected_amount: 41666.67 },
      { due_date: "2026-12-17", expected_amount: 500 },
      { due_date: today, expected_amount: "300.10", paid_amount: "100.05" },
    ] },
    { installment_number: "002", payments: [
      { due_date: today, expected_amount: 100.15 },
      { due_date: today, expected_amount: 400, is_paid: true, paid_amount: 400 },
    ] },
  ] }, today);
  assert.deepEqual(result.next, { date: today, amount: 300.20 });
  assert.equal(result.progress.toFixed(1), "16.7");
  assert.equal(result.history.length, 2);
  assert.equal(result.history[0].date, null);
  assert.equal(result.history[0].amount, 100.05);
});

test("uses actual payment dates in descending order, without substituting due dates", () => {
  const { history, next, progress } = clientSummary({
    summary: { total_paid: 5000, total_remaining: 0 },
    installments: [{ installment_number: "0001", term_months: 3, payments: [
      { payment_number: 1, is_paid: true, paid_amount: 1500, due_date: "2026-10-25" },
      { payment_number: 2, is_paid: true, paid_amount: 1500, paid_date: "2026-11-15" },
      { payment_number: 3, is_paid: true, paid_amount: 2000, paid_at: "2026-12-15T21:15:00Z" },
    ] }],
  }, today);
  assert.equal(progress, 100);
  assert.equal(next, null);
  assert.deepEqual(history.map(p => p.date), ["2026-12-16", "2026-11-15", null]);
  assert.equal(history[0].contract, "0001");
});

test("shows the latest scheduled payments first when actual dates are unavailable", () => {
  const payments = Array.from({ length: 7 }, (_, i) => ({
    payment_number: i + 1, paid_amount: 100, is_paid: true, due_date: "2026-0" + (i + 1) + "-01",
  }));
  const { history } = clientSummary({ summary, installments: [{ payments }] }, today);
  assert.deepEqual(history.slice(0, 5).map(row => row.number), [7, 6, 5, 4, 3]);
  assert.ok(history.every(row => row.date === null));
});

test("handles missing schedules and zero totals", () => {
  assert.deepEqual(clientSummary({
    summary: { total_paid: 0, total_remaining: 0 }, installments: [{}],
  }, today), { progress: null, next: null, history: [] });
});
