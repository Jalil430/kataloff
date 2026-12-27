// Compare calendar days in the same time zone, including when a client is travelling.
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Moscow", year: "numeric", month: "2-digit", day: "2-digit",
});

export function day(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return calendar.format(date);
}

// Use the same Moscow calendar day for the summary, contract and individual rows.
export function paymentStatus(payment, today) {
  if (payment.is_paid) return "paid";
  const due = day(payment.due_date);
  if (!due) return "unknown";
  if (due < today) return "overdue";
  return due === today ? "today" : "upcoming";
}

export function contractStatus(payments, today) {
  if (!payments?.length) return "unknown";
  const statuses = payments.map(payment => paymentStatus(payment, today));
  if (statuses.every(status => status === "paid")) return "paid";
  if (statuses.includes("overdue")) return "overdue";
  if (statuses.includes("today")) return "today";
  return statuses.includes("upcoming") ? "upcoming" : "unknown";
}

function kopecks(value) {
  if (value == null || value === "" || !Number.isFinite(Number(value))) return null;
  return Math.round(Number(value) * 100);
}

export function clientSummary({ summary, installments }, today = day(new Date())) {
  const paid = kopecks(summary.total_paid);
  const remaining = kopecks(summary.total_remaining);
  const total = paid != null && remaining != null ? paid + remaining : 0;
  const progress = total > 0 ? Math.min(100, Math.max(0, 100 * paid / total)) : null;
  let next = null;
  const history = [];

  for (const contract of installments) {
    for (const payment of contract.payments ?? []) {
      const received = kopecks(payment.paid_amount);
      const expected = kopecks(payment.expected_amount);
      const due = day(payment.due_date);

      if (payment.is_paid || received > 0) {
        history.push({
          date: day(payment.paid_at ?? payment.paid_date ?? payment.payment_date),
          due,
          contract: contract.installment_number,
          number: payment.payment_number,
          term: contract.term_months,
          amount: received == null ? null : received / 100,
        });
      }
      if (payment.is_paid || remaining === 0 || expected == null) continue;
      const unpaid = expected - (received ?? 0);
      if (!due || due < today || unpaid <= 0) continue;
      // Combine instalments due on the earliest day, keeping overdue debt separate.
      if (!next || due < next.date) next = { date: due, kopecks: 0 };
      if (due === next.date) next.kopecks += unpaid;
    }
  }

  // Keep undated entries after confirmed dates. Use the schedule only for ordering.
  history.sort((a, b) =>
    (b.date ?? "").localeCompare(a.date ?? "") ||
    (b.due ?? "").localeCompare(a.due ?? "") ||
    (b.number ?? 0) - (a.number ?? 0)
  );
  return {
    next: next && { date: next.date, amount: next.kopecks / 100 },
    progress,
    history,
  };
}
