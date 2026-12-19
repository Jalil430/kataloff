import { useState } from "react";
import { TbChevronDown } from "react-icons/tb";

const HISTORY_LIMIT = 5;
const currency = new Intl.NumberFormat("ru-RU", {
  style: "currency", currency: "RUB", minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const percent = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const panel = "rounded-2xl border border-[#dfe5ee] bg-white";
const label = "text-sm font-medium text-[#596982] sm:text-base";
const heading = "text-lg font-bold text-[#151f32] sm:text-xl";

function money(value) {
  return value == null || !Number.isFinite(Number(value)) ? "—" : currency.format(value);
}

function DateLabel({ date }) {
  return date ? <time dateTime={date}>{date.split("-").reverse().join(".")}</time> : "—";
}

export function ClientSummary({ client, summary, progress, next }) {
  const settled = Number(summary.total_remaining) === 0 && summary.total_remaining != null;
  return (
    <section aria-labelledby="summary-heading" className="mb-3 text-[#151f32] tabular-nums">
      <h2 id="summary-heading" className="mb-5 text-base font-semibold wrap-anywhere sm:mb-6 sm:text-xl">
        {client.name}
      </h2>

      <dl className="flex flex-wrap gap-3 sm:gap-5">
        <div className="flex flex-1 flex-col justify-between gap-2 rounded-2xl border border-[#cbdcff] bg-[#f3f6ff] p-3 sm:p-5 lg:px-6">
          <dt className={label}>Остаток</dt>
          <dd className="text-[clamp(1rem,4.6vw,2rem)] font-bold whitespace-nowrap">
            {money(summary.total_remaining)}
          </dd>
        </div>
        <div className={panel + " flex flex-1 flex-col justify-between gap-2 p-3 sm:p-5 lg:px-6"}>
          <dt className={label}>Оплачено</dt>
          <dd className="text-[clamp(1rem,4.6vw,2rem)] font-bold whitespace-nowrap text-[#00885f]">
            {money(summary.total_paid)}
          </dd>
        </div>
      </dl>

      <dl className={panel + " mt-3 grid gap-3 p-4 sm:mt-5 sm:grid-cols-2 sm:gap-0 sm:py-4 sm:px-6"}>
        <div className="sm:pr-6">
          <dt className={label}>Ближайший платёж</dt>
          <dd className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            {next ? (
              <>
                <span className="text-lg font-bold sm:text-xl">{money(next.amount)}</span>
                <span className="text-sm font-semibold sm:text-base"><DateLabel date={next.date} /></span>
              </>
            ) : (
              <span className="font-semibold">{settled ? "Всё оплачено" : "Нет предстоящих платежей"}</span>
            )}
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-[#dfe5ee] pt-3 sm:block sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
          <dt className={label}>Просрочено</dt>
          <dd className={"text-lg font-bold sm:mt-1 sm:text-xl" + (summary.total_overdue > 0 ? " text-red-700" : "")}>
            {money(summary.total_overdue)}
          </dd>
        </div>
      </dl>

      <h3 id="progress-heading" className={heading + " mt-5 mb-3 sm:mt-6"}>Прогресс погашения</h3>
      <div className={panel + " p-4 sm:px-6 sm:py-5"}>
        {progress == null ? <p>Нет данных для расчёта</p> : (
          <>
            <p className="mb-3 text-sm sm:text-base">
              Оплачено {percent.format(progress < 100 ? Math.min(progress, 99.9) : 100)} %
            </p>
            <div role="progressbar" aria-labelledby="progress-heading" aria-valuenow={progress}
              className="h-3 overflow-hidden rounded-full bg-[#e7edf5]">
              <div className="h-full rounded-full bg-[#1d70f9]" style={{ width: progress + "%" }} />
            </div>
          </>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className={heading}>Договоры{summary.total_installments > 1 && " (" + summary.total_installments + ")"}</h3>
        {summary.total_installments > 1 && client.searched_installment_number && (
          <span className="text-sm text-[#596982] wrap-anywhere">Поиск по договору № {client.searched_installment_number}</span>
        )}
      </div>
    </section>
  );
}

function paymentLabel(row) {
  if (row.number === 0) return "Первый взнос";
  if (row.number == null) return "—";
  return row.term ? row.number + "/" + row.term : "№ " + row.number;
}

export function PaymentHistory({ history }) {
  const [expanded, setExpanded] = useState(false);
  if (!history.length) return null;
  const hasDates = history.some(row => row.date);
  const visibleRows = expanded ? history : history.slice(0, HISTORY_LIMIT);
  return (
    <section aria-labelledby="history-heading" className="mt-6 mb-6 text-[#151f32]">
      <h3 id="history-heading" className={heading + " mb-3"}>История платежей</h3>
      <div className={panel + " overflow-hidden"}>
        <table aria-labelledby="history-heading" className="w-full table-fixed text-left text-xs tabular-nums sm:text-base">
          <thead className="bg-[#f3f5f8] text-[#596982]">
            <tr className="[&>th]:py-3 [&>th]:font-medium">
              <th scope="col" className="w-[32%] pl-3 sm:pl-6">{hasDates ? "Дата оплаты" : "Платёж"}</th>
              <th scope="col" className="w-[28%]">Договор</th>
              <th scope="col" className="pr-3 text-right sm:pr-6">Сумма</th>
            </tr>
          </thead>
          <tbody id="payment-rows" className="divide-y divide-[#e7edf5] font-semibold wrap-anywhere">
            {visibleRows.map((row, i) => (
              <tr key={i}>
                <td className="py-4 pl-3 sm:pl-6">{hasDates ? <DateLabel date={row.date} /> : paymentLabel(row)}</td>
                <td className="pr-1">№{row.contract}</td>
                <td className="py-3 pr-3 text-right sm:pr-6">
                  {money(row.amount)}
                  {hasDates && row.number != null && (
                    <div className="mt-0.5 text-xs font-medium text-[#596982] sm:text-sm">{paymentLabel(row)}</div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.length > HISTORY_LIMIT && (
          <button type="button" aria-expanded={expanded} aria-controls="payment-rows"
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 border-t border-[#e7edf5] text-sm font-semibold text-[#087567] hover:bg-gray-50"
            onClick={() => setExpanded(value => !value)}>
            {expanded ? "Свернуть" : "Показать все платежи (" + history.length + ")"}
            <TbChevronDown aria-hidden="true" size={20}
              className={"transition-transform " + (expanded ? "rotate-180" : "")} />
          </button>
        )}
      </div>
    </section>
  );
}
