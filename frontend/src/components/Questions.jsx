import { compute, getInstallmentLimits } from "../lib/api.js";

const rub = value => value.toLocaleString("ru-RU") + " ₽";
const price = 50_000;
const example = compute({ price, term: 3, hasGuarantor: true, hasDown: false });
const downOnly = getInstallmentLimits(false, true);
const guarantorOnly = getInstallmentLimits(true, false);
const both = getInstallmentLimits(true, true);

const questions = [
  ["Как узнать наценку до подачи заявки?",
    `Из итоговой цены вычтите цену товара в магазине. Например, для покупки за ${rub(price)} на три месяца с поручителем и без первого взноса калькулятор показывает три платежа по ${rub(example.monthlyPayment)}. Всего вы заплатите ${rub(example.total)}, из них наценка составит ${rub(example.totalMarkup)}. Это предварительный расчёт.`],
  ["Можно ли оформить рассрочку без поручителя?",
    `Да, если цена товара не превышает ${rub(downOnly.maxPrice)}. Нужен первый взнос от 20% общей суммы рассрочки с учётом наценки. Максимальный срок по калькулятору — ${downOnly.maxTerm} месяцев.`],
  ["Можно ли обойтись без первого взноса?",
    `С поручителем можно подать заявку без первого взноса на товар до ${rub(guarantorOnly.maxPrice)} на срок до ${guarantorOnly.maxTerm} месяцев. Если есть и поручитель, и первый взнос, лимит цены товара составляет ${rub(both.maxPrice)}, а срок — до ${both.maxTerm} месяцев. Решение принимаем после рассмотрения заявки.`],
  ["Где посмотреть остаток и дату следующего платежа?",
    <>Откройте личную ссылку от Kataloff на телефоне. В кабинете вы увидите свои договоры, остаток и график платежей. Если ссылки нет под рукой, перейдите в раздел <a href="/check/" className="font-semibold text-[#043c6f] underline underline-offset-4">«Мои рассрочки»</a> и укажите ФИО и номер рассрочки. Не пересылайте личную ссылку другим людям.</>],
];

export default function Questions() {
  return (
    <section className="bg-white px-6 py-16 lg:py-20" aria-labelledby="questions-title">
      <div className="mx-auto max-w-3xl">
        <h2 id="questions-title" className="mb-8 text-center text-3xl font-bold text-[#223042] md:text-4xl">
          Вопросы о рассрочке
        </h2>
        {questions.map(([question, answer]) => (
          <details key={question} className="border-b border-gray-200 text-[#223042]">
            <summary className="cursor-pointer rounded-sm py-5 font-semibold marker:text-[#2d9f8a] focus-visible:outline-2 focus-visible:outline-[#043c6f] md:text-lg">
              {question}
            </summary>
            <p className="pb-6 leading-relaxed text-gray-600">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
