import { useState } from "react";
import { TbChevronDown, TbFileDescription } from "react-icons/tb";
import { clientSummary, contractStatus, day, paymentStatus } from "../lib/clientSummary.js";

const HISTORY_LIMIT = 5;
const amount = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 0 });
const precise = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB" });
const percent = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const dateLabel = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow",
});

function money(value) {
  if (value == null || value === "" || !Number.isFinite(Number(value))) return "—";
  return (Number.isInteger(Number(value)) ? amount : precise).format(value);
}

function DateLabel({ date, long = false }) {
  if (!date) return "—";
  return (
    <time dateTime={date}>
      {long ? dateLabel.format(new Date(date)) : date.split("-").reverse().join(".")}
    </time>
  );
}

function Balances({ summary, progress, next }) {
  const settled = summary.total_remaining != null && Number(summary.total_remaining) === 0;
  const progressLabel = percent.format(progress < 100 ? Math.min(progress, 99.9) : 100);
  return (
    <section className="account-balances" aria-label="Сводка по рассрочкам">
      <div className="balance-primary">
        <h2>Осталось выплатить</h2>
        <strong>{money(summary.total_remaining)}</strong>
        <div className="balance-line">
          <span>Оплачено <b>{money(summary.total_paid)}</b></span>
          {progress != null && <span>{progressLabel}%</span>}
        </div>
        {progress != null && (
          <progress aria-label="Прогресс погашения" value={progress} max="100" />
        )}
      </div>
      <div className="finance-panel balance-next">
        <div className="next-payment">
          <h2>Ближайший платёж</h2>
          {next ? (
            <>
              <strong>{money(next.amount)}</strong>
              <DateLabel date={next.date} long />
            </>
          ) : <b>{settled ? "Всё оплачено" : "Нет предстоящих платежей"}</b>}
        </div>
        <div className="balance-line" data-overdue={summary.total_overdue > 0}>
          Просрочено <b>{money(summary.total_overdue)}</b>
        </div>
      </div>
    </section>
  );
}

const statuses = {
  paid: "Оплачено", overdue: "Просрочено", today: "К оплате", upcoming: "Предстоящий",
};

function Status({ value, fallback, contract = false }) {
  const text = contract && value === "upcoming" ? "По графику" : statuses[value] || fallback || "Нет данных";
  return <span className="account-status" data-status={value}>{text}</span>;
}

function Agreement({ contract, today }) {
  const { installment_number: number, payments } = contract;
  return (
    <details className="agreement">
      <summary>
        <span className="agreement-title">
          <TbFileDescription aria-hidden="true" size={25} />
          <span>
            <strong>{contract.product_name || "Рассрочка"}</strong>
            <small>№ {number} · {contract.term_months} мес.</small>
          </span>
        </span>
        <span className="agreement-amount">Стоимость <b>{money(contract.installment_price)}</b></span>
        <span className="agreement-amount">Остаток <b>{money(contract.remaining_amount)}</b></span>
        <Status contract value={contractStatus(payments, today)} fallback={contract.payment_status} />
        <TbChevronDown className="agreement-arrow" aria-hidden="true" size={22} />
      </summary>
      <div className="agreement-schedule">
        <h3>График платежей</h3>
        {!payments?.length ? <p>В этом договоре пока нет графика платежей.</p> : (
          <ol>
            {payments.map((payment, index) => (
              <li key={index}>
                <span>{payment.payment_number === 0 ? "Первый взнос" : "Месяц " + (payment.payment_number ?? index + 1)}</span>
                <span>Срок оплаты <DateLabel date={day(payment.due_date)} /></span>
                <div>
                  <b>{money(payment.is_paid && payment.paid_amount != null ? payment.paid_amount : payment.expected_amount)}</b>
                  {!payment.is_paid && payment.paid_amount > 0 && <small>Внесено {money(payment.paid_amount)}</small>}
                </div>
                <Status value={paymentStatus(payment, today)} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
}

function paymentLabel(row) {
  if (row.number === 0) return "Первый взнос";
  if (row.number == null) return "—";
  return row.term ? row.number + " из " + row.term : "№ " + row.number;
}

function PaymentHistory({ history }) {
  const [expanded, setExpanded] = useState(false);
  if (!history.length) return null;
  const hasDates = history.some(row => row.date);
  const rows = expanded ? history : history.slice(0, HISTORY_LIMIT);
  return (
    <section className="account-section">
      <h2 id="history-heading">История платежей</h2>
      <div className="finance-panel account-history">
        <table aria-labelledby="history-heading">
          <thead>
            <tr>
              <th scope="col">{hasDates ? "Дата оплаты" : "Платёж"}</th>
              <th scope="col">Договор</th>
              <th scope="col">Сумма</th>
            </tr>
          </thead>
          <tbody id="payment-rows">
            {rows.map((row, i) => (
              <tr key={i}>
                <td>{hasDates ? <DateLabel date={row.date} /> : paymentLabel(row)}</td>
                <td>№ {row.contract}</td>
                <td>
                  <b>{money(row.amount)}</b>
                  {hasDates && row.number != null && <small>{paymentLabel(row)}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.length > HISTORY_LIMIT && (
          <button type="button" aria-expanded={expanded} aria-controls="payment-rows"
            className="finance-link history-expand" onClick={() => setExpanded(value => !value)}>
            {expanded ? "Свернуть" : "Показать все платежи (" + history.length + ")"}
            <TbChevronDown aria-hidden="true" size={20} />
          </button>
        )}
      </div>
    </section>
  );
}

export function ClientSummary({ data }) {
  const { summary, client, installments } = data;
  const today = day(new Date());
  const { progress, history, next } = clientSummary(data, today);
  return (
    <>
      <Balances summary={summary} progress={progress} next={next} />
      <section className="account-section">
        <div className="account-section-title">
          <h2>Договоры <span>({installments.length})</span></h2>
          {installments.length > 1 && client.searched_installment_number && (
            <p>Поиск по договору № {client.searched_installment_number}</p>
          )}
        </div>
        <div className="finance-panel agreements">
          {installments.map((contract, i) => <Agreement key={i} contract={contract} today={today} />)}
        </div>
      </section>
      <PaymentHistory history={history} />
    </>
  );
}
