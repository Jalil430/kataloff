import { TbPlus } from "react-icons/tb";
import { getInstallmentLimits } from "../lib/api.js";
import Link from "./SiteLink.jsx";

const rub = value => value.toLocaleString("ru-RU") + " ₽";
const downOnly = getInstallmentLimits(false, true);
const guarantorOnly = getInstallmentLimits(true, false);
const both = getInstallmentLimits(true, true);

const questions = [
  ["Можно ли оформить рассрочку без поручителя?",
    `Да, если цена товара не превышает ${rub(downOnly.maxPrice)}. Нужен первый взнос от 20% общей суммы рассрочки с учётом наценки. Максимальный срок по калькулятору — ${downOnly.maxTerm} месяцев.`],
  ["Можно ли обойтись без первого взноса?",
    `С поручителем можно подать заявку без первого взноса на товар до ${rub(guarantorOnly.maxPrice)} на срок до ${guarantorOnly.maxTerm} месяцев. Если есть и поручитель, и первый взнос, лимит цены товара составляет ${rub(both.maxPrice)}, а срок — до ${both.maxTerm} месяцев. Решение принимаем после рассмотрения заявки.`],
  ["Где посмотреть остаток и дату следующего платежа?",
    <>Откройте личную ссылку от Kataloff на телефоне. В кабинете вы увидите свои договоры, остаток и график платежей. Если ссылки нет под рукой, перейдите в раздел <Link to="/check">«Мои рассрочки»</Link> и укажите ФИО и номер рассрочки.</>],
];

export default function Questions() {
  return (
    <section className="site-width home-questions" id="questions" aria-labelledby="questions-title">
      <h2 id="questions-title">Частые вопросы</h2>
      <div>
        {questions.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}<TbPlus size={24} aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
