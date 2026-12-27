import { useLayoutEffect, useRef, useState } from "react";
import {
  TbArrowRight, TbChevronDown, TbInfoCircle, TbRefresh, TbUserCheck, TbWallet,
} from "react-icons/tb";
import { calculateInstallment, getDownPaymentBounds, getInstallmentLimits } from "../lib/api.js";
import { fmtRub } from "../lib/format.js";
import ModalForm from "./ModalForm.jsx";
import ContactSection from "./ContactSection.jsx";
import TermWheel from "./TermWheel.jsx";

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const minPrice = 5000;
const minTerm = 3;

function initialPlan(state) {
  const limits = getInstallmentLimits(true, false);
  return {
    hasGuarantor: true, hasDown: false, downPayment: 0,
    price: Number.isInteger(state?.price) ? clamp(state.price, minPrice, limits.maxPrice) : 50_000,
    term: Number.isInteger(state?.term) ? clamp(state.term, minTerm, limits.maxTerm) : minTerm,
  };
}

// Keep the typed string while editing (e.g. the first digit of "12" months).
// Only valid values reach the quote. On blur, apply the nearest allowed value.
function AmountField({ id, label, value, min, max, unit, onChange, stepper = false }) {
  const [draft, setDraft] = useState(null);
  const outOfRange = draft !== null && (Number(draft) < min || Number(draft) > max);

  function edit(event) {
    const digits = event.target.value.replace(/\D/g, "");
    setDraft(digits);
    const next = Number(digits);
    if (next >= min && next <= max) onChange(next);
  }

  return (
    <div className="amount-field" data-unit={unit}>
      <input
        id={id} type="text" inputMode="numeric" autoComplete="off"
        aria-label={label} aria-invalid={outOfRange}
        {...(stepper && {
          role: "spinbutton", "aria-valuemin": min, "aria-valuemax": max,
          "aria-valuenow": value, "aria-valuetext": value + " мес.",
        })}
        value={draft ?? number.format(value)}
        onFocus={event => event.target.select()} onChange={edit}
        onBlur={() => {
          if (outOfRange) onChange(clamp(Number(draft), min, max));
          setDraft(null);
        }}
        onKeyDown={event => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") setDraft(null);
          if (stepper && ["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const next = { ArrowUp: value + 1, ArrowDown: value - 1, Home: min, End: max };
            setDraft(null);
            onChange(clamp(next[event.key], min, max));
          }
        }}
      />
      <span aria-hidden="true">{unit}</span>
    </div>
  );
}

function TermSetting(props) {
  const [wheelEnabled, setWheelEnabled] = useState(false);

  useLayoutEffect(() => {
    // Keep a narrow desktop window editable and a landscape phone swipeable.
    const touch = window.matchMedia("(pointer: coarse)");
    const sync = () => setWheelEnabled(touch.matches);
    sync();
    touch.addEventListener("change", sync);
    return () => touch.removeEventListener("change", sync);
  }, []);

  const label = <label htmlFor="term">Срок рассрочки</label>;
  const field = <AmountField id="term" unit="мес." stepper={wheelEnabled} {...props} />;
  const slider = <Range step={1} label="Срок рассрочки в месяцах" format={n => n + " мес."} {...props} />;

  if (wheelEnabled) {
    return (
      <div className="term-setting">
        <div className="calc-field">{label}{slider}</div>
        <TermWheel {...props}>{field}</TermWheel>
      </div>
    );
  }
  return (
    <div className="calc-field">
      <div className="calc-line">{label}{field}</div>
      {slider}
    </div>
  );
}

function Range({ min, max, step, value, label, onChange, format = fmtRub }) {
  // A native step would round off custom amounts and sometimes make 100% unreachable.
  const nativeStep = (max - min) % step === 0 && (value - min) % step === 0;

  function slide(event) {
    const raw = event.currentTarget.valueAsNumber;
    const nearest = min + Math.round((raw - min) / step) * step;
    onChange(max - raw < Math.abs(nearest - raw) ? max : nearest);
  }

  function moveByStep(event) {
    const position = (value - min) / step;
    let next;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") next = Math.floor(position) + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = Math.ceil(position) - 1;
    else return;
    event.preventDefault();
    onChange(clamp(min + next * step, min, max));
  }

  return (
    <>
      <input
        key={max}
        className="calc-range" type="range" min={min} max={max} step={nativeStep ? step : "any"} value={value}
        aria-label={label} aria-valuetext={format(value)}
        style={{ "--filled": `${100 * (value - min) / (max - min)}%` }}
        onChange={slide} onKeyDown={nativeStep ? undefined : moveByStep}
      />
      <div className="range-ends" aria-hidden="true">
        <span>{format(min)}</span><span>{format(max)}</span>
      </div>
    </>
  );
}

function Option({ icon, label, checked, onChange, disabled, hint }) {
  return (
    <button
      type="button" className="calc-option" role="switch" aria-label={label}
      aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
    >
      {icon}
      <span>{label}{hint && <small>{hint}</small>}</span>
      <span className="toggle-track" aria-hidden="true" />
    </button>
  );
}

const conditions = [
  ["С поручителем, без взноса", getInstallmentLimits(true, false)],
  ["Со взносом, без поручителя", getInstallmentLimits(false, true)],
  ["С поручителем и взносом", getInstallmentLimits(true, true)],
];

function Conditions() {
  return (
    <details className="calc-limits">
      <summary>
        <TbInfoCircle size={21} aria-hidden="true" />
        Условия и лимиты
        <TbChevronDown size={20} aria-hidden="true" />
      </summary>
      <dl>
        {conditions.map(([label, limits]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>До {fmtRub(limits.maxPrice)} · до {limits.maxTerm} мес.</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default function Calculator({ initial }) {
  const [plan, setPlan] = useState(() => initialPlan(initial));
  // A new quote link can change just the fragment in an already open calculator.
  useLayoutEffect(() => {
    function applyQuoteLink() {
      const params = new URLSearchParams(window.location.hash.slice(1));
      if (params.has("price") && params.has("term")) {
        setPlan(initialPlan({ price: Number(params.get("price")), term: Number(params.get("term")) }));
      }
    }
    applyQuoteLink();
    window.addEventListener("hashchange", applyQuoteLink);
    return () => window.removeEventListener("hashchange", applyQuoteLink);
  }, []);
  const dialog = useRef(null);
  const { price, term, hasGuarantor, hasDown } = plan;
  const { maxPrice, maxTerm } = getInstallmentLimits(hasGuarantor, hasDown);
  const bounds = getDownPaymentBounds(price, term);
  const quote = calculateInstallment(plan);
  const { monthlyPayment, total, downPayment, totalMarkup } = quote;

  function update(patch) {
    const next = { ...plan, downPayment, ...patch };
    if (!next.hasGuarantor) next.hasDown = true;
    if (!next.hasDown) next.downPayment = 0;
    const limits = getInstallmentLimits(next.hasGuarantor, next.hasDown);
    next.price = Math.min(next.price, limits.maxPrice);
    next.term = Math.min(next.term, limits.maxTerm);
    setPlan(next);
  }

  const priceProps = {
    min: minPrice, max: maxPrice, value: price, onChange: price => update({ price }),
  };
  const termProps = {
    min: minTerm, max: maxTerm, value: term, onChange: term => update({ term }),
  };
  const downProps = {
    ...bounds, value: downPayment, onChange: downPayment => update({ downPayment }),
  };

  return (
    <>
      <main className="finance finance-wash">
        <div className="site-width finance-inner">
          <div className="finance-title">
            <h1>Калькулятор <span>рассрочки</span></h1>
            <button type="button" className="finance-link reset-plan" onClick={() => setPlan(initialPlan())}>
              <TbRefresh size={19} aria-hidden="true" /> Сбросить
            </button>
          </div>
          <div className="calc-layout">
            <section className="finance-panel calc-controls" aria-label="Условия покупки">
              <div className="calc-field">
                <div className="calc-line">
                  <label htmlFor="price">Стоимость товара</label>
                  <AmountField id="price" unit="₽" {...priceProps} />
                </div>
                <Range step={1000} label="Стоимость товара, рубли" {...priceProps} />
              </div>
              <TermSetting {...termProps} />
              <div className="calc-options">
                <Option icon={<TbUserCheck aria-hidden="true" />} label="Поручитель" checked={hasGuarantor}
                  onChange={hasGuarantor => update({ hasGuarantor })} />
                <Option icon={<TbWallet aria-hidden="true" />} label="Первый взнос" checked={hasDown} disabled={!hasGuarantor}
                  hint={!hasGuarantor && "Без поручителя обязателен взнос от 20%"}
                  onChange={hasDown => update({ hasDown })} />
              </div>
              {hasDown && (
                <div className="calc-field down-payment">
                  <div className="calc-line">
                    <AmountField label="Сумма первого взноса" unit="₽" {...downProps} />
                    <AmountField label="Первый взнос в процентах" unit="%" min={20} max={100}
                      value={Math.trunc(100 * (downPayment / bounds.max))}
                      onChange={percent => update({ downPayment: bounds.max * percent / 100 })} />
                  </div>
                  <Range step={500} label="Первый взнос, рубли" {...downProps} />
                </div>
              )}
              <Conditions />
            </section>

            <section className="quote" aria-label="Расчёт рассрочки">
              <div className="quote-payment">
                <h2>Ежемесячный платёж</h2>
                <output aria-label="Ежемесячный платёж" htmlFor="price term">{fmtRub(monthlyPayment)}</output>
              </div>
              <div className="quote-details">
                <dl>
                  <div><dt>Стоимость товара</dt><dd>{fmtRub(price)}</dd></div>
                  <div><dt>Первый взнос</dt><dd>{fmtRub(downPayment)}</dd></div>
                  <div><dt>Наценка за месяц</dt><dd>{totalMarkup % term !== 0 && "≈ "}{fmtRub(totalMarkup / term)}</dd></div>
                  <div className="quote-total"><dt>Итоговая стоимость</dt><dd>{fmtRub(total)}</dd></div>
                </dl>
                <button type="button" className="site-action site-light-action" onClick={() => dialog.current.showModal()}>
                  Оформить рассрочку <TbArrowRight size={22} aria-hidden="true" />
                </button>
                <p>Расчёт предварительный. Точные условия согласуйте с менеджером.</p>
              </div>
            </section>
          </div>
        </div>
        <ModalForm dialog={dialog} plan={plan} quote={quote} />
      </main>
      <ContactSection />
    </>
  );
}
