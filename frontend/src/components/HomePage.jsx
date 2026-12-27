import { useState } from "react";
import Link from "./SiteLink.jsx";
import {
  TbArrowRight, TbChevronDown, TbCalendarMonth,
  TbShoppingBag, TbWallet,
} from "react-icons/tb";
import { calculateInstallment, getInstallmentLimits } from "../lib/api.js";
import { fmtRub } from "../lib/format.js";
import ContactSection from "./ContactSection.jsx";
import Questions from "./Questions.jsx";

const both = getInstallmentLimits(true, true);
const guarantorOnly = getInstallmentLimits(true, false);
const terms = [3, 6, guarantorOnly.maxTerm];

const steps = [
  ["Выберите товар", "Узнайте цену в магазине и подберите удобный срок в калькуляторе."],
  ["Отправьте заявку", "Укажите имя и название товара. Отправьте расчёт менеджеру в WhatsApp и согласуйте условия."],
  ["Заберите покупку", "После одобрения Kataloff выкупит товар. Подпишите договор, заберите покупку и платите по графику."],
];

function Example() {
  const [price, setPrice] = useState(50_000);
  const [term, setTerm] = useState(6);
  const { monthlyPayment, total } = calculateInstallment({
    price, term, hasGuarantor: true, hasDown: false,
  });
  const min = 5_000;

  return (
    <section className="payment-example" aria-labelledby="example-title">
      <h3 id="example-title">Пример расчёта</h3>
      <p>С поручителем, без первого взноса</p>
      <div className="example-price">
        <label htmlFor="example-amount">Цена товара</label>
        <strong>{fmtRub(price)}</strong>
      </div>
      <input
        id="example-amount"
        type="range"
        min={min}
        max={guarantorOnly.maxPrice}
        step={1000}
        value={price}
        aria-valuetext={fmtRub(price)}
        onChange={event => setPrice(event.target.valueAsNumber)}
        style={{ "--filled": `${100 * (price - min) / (guarantorOnly.maxPrice - min)}%` }}
      />
      <div
        className="example-terms"
        role="group"
        aria-label="Срок рассрочки"
        style={{ "--selection": terms.indexOf(term) }}
      >
        {terms.map(months => (
          <button
            key={months}
            type="button"
            aria-pressed={term === months}
            onClick={() => setTerm(months)}
          >
            {months} мес.
          </button>
        ))}
      </div>
      <output htmlFor="example-amount" aria-atomic="true">
        <strong>{fmtRub(monthlyPayment)} <span>в месяц</span></strong>
        Итоговая стоимость {fmtRub(total)}
      </output>
      <Link to="/calculator" state={{ price, term }} className="site-action site-light-action">
        Открыть калькулятор <TbArrowRight aria-hidden="true" size={21} />
      </Link>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <main className="home">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="site-width hero-copy">
            <h1 id="home-title">Исламская <span>рассрочка</span></h1>
            <p>Вы выбираете товар. Kataloff покупает его и&nbsp;продаёт вам в&nbsp;рассрочку с&nbsp;фиксированной наценкой.</p>
            <div className="hero-actions">
              <Link to="/calculator" className="site-action site-light-action">
                Рассчитать платёж <TbArrowRight aria-hidden="true" size={22} />
              </Link>
              <Link to="/#how" className="site-action hero-explain">
                Как это работает <TbChevronDown aria-hidden="true" size={19} />
              </Link>
            </div>
          </div>
        </section>

        <dl id="terms" className="site-width home-terms" aria-label="Условия рассрочки">
          <div>
            <dt><TbShoppingBag aria-hidden="true" />С поручителем и взносом</dt>
            <dd>До {fmtRub(both.maxPrice)}</dd>
          </div>
          <div>
            <dt><TbCalendarMonth aria-hidden="true" />Срок рассрочки</dt>
            <dd>3–{both.maxTerm} месяцев</dd>
          </div>
          <div>
            <dt><TbWallet aria-hidden="true" />Первый взнос с поручителем</dt>
            <dd>От 0 ₽</dd>
          </div>
        </dl>

        <section id="how" className="home-process">
          <div className="site-width home-process-inner">
            <div>
              <h2>Как это работает</h2>
              <p>Жители Грозного и других городов и сёл Чечни могут подать заявку онлайн.</p>
              <ol>
                {steps.map(([title, text]) => (
                  <li key={title}>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
            </div>
            <Example />
          </div>
        </section>
        <Questions />
      </main>
      <ContactSection />
    </>
  );
}
