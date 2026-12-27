import { day } from "./clientSummary.js";

// Used only by the standalone showcase. No real accounts or lookup fields.
export function exampleAccount() {
  const [year, month, date] = day(new Date()).split("-").map(Number);
  function example(number, product, term, paid, monthly, dueDay) {
    const lastPaidMonth = month - 1 - (date < dueDay ? 1 : 0);
    const payments = Array.from({ length: term }, (_, i) => {
      const due = new Date(Date.UTC(year, lastPaidMonth - paid + 1 + i, dueDay));
      const received = new Date(due);
      received.setUTCDate(due.getUTCDate() - 2);
      return {
        payment_number: i + 1,
        expected_amount: monthly,
        due_date: day(due),
        is_paid: i < paid,
        paid_amount: i < paid ? monthly : 0,
        paid_at: i < paid ? day(received) : null,
      };
    });
    return {
      installment_number: number, product_name: product, term_months: term,
      installment_price: monthly * term, remaining_amount: monthly * (term - paid), payments,
    };
  }
  const installments = [
    example("000128", "Смартфон", 6, 3, 10_750, 8),
    example("000093", "Наушники", 3, 3, 5_000, 14),
  ];
  const total = installments.reduce((sum, item) => sum + item.installment_price, 0);
  const remaining = installments.reduce((sum, item) => sum + item.remaining_amount, 0);
  return {
    client: { name: "Адам Алиев", searched_installment_number: "000128" },
    summary: {
      total_installments: installments.length, total_amount: total,
      total_paid: total - remaining, total_remaining: remaining, total_overdue: 0,
    },
    installments,
  };
}
