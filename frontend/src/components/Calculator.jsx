import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import { TbBulb, TbInfoCircle } from "react-icons/tb";
import { compute, getInstallmentLimits, sendCalc, getWhatsAppNumber } from "../lib/api.js";
import ModalForm from "./ModalForm.jsx";
import ContactSection from "./ContactSection.jsx";

/** ===== палитра ===== */
const LOGO_BLUE = "#043c6f";
const LOGO_BLUE_HOVER = "#032f5a";
const LOGO_GREEN = "#5bc5a7";
const LOGO_MID = "#2d9f8a";
const INFO_BLUE = "#42A5F5";
const INFO_BLUE_BG = "#E3F2FD";

/** ===== утилиты ===== */
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const roundUpTo50 = (n) => Math.ceil(Math.max(n, 0) / 50) * 50;
const normalizeDownPaymentAmount = (amount, max) =>
  Math.min(roundUpTo50(amount), max);
const fmtRub =
  (n) =>
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(
      Number.isFinite(n) ? n : 0
    ) + " ₽";
const WITH_DOWN_MARKUP_BY_TERM = {
  3: 14.4,
  4: 19.2,
  5: 24,
  6: 24,
  7: 28.8,
  8: 33.6,
  9: 38.4,
  10: 43.2,
  11: 48,
  12: 52.8,
};
const WITHOUT_DOWN_MARKUP_BY_TERM = {
  3: 19.2,
  4: 24,
  5: 28.8,
  6: 28.8,
  7: 33.6,
  8: 38.4,
  9: 43.2,
  10: 48,
  11: 52.8,
  12: 57.6,
};

const getTradeMarkupPercent = (term, hasDown) => {
  const normalizedTerm = Math.round(clamp(Number(term) || 3, 3, 12));
  const markupTable = hasDown
    ? WITH_DOWN_MARKUP_BY_TERM
    : WITHOUT_DOWN_MARKUP_BY_TERM;

  return markupTable[normalizedTerm];
};

const getInstallmentTotal = (price, term, hasDown) => {
  const safePrice = Number.isFinite(price) ? price : 0;
  return safePrice * (1 + getTradeMarkupPercent(term, hasDown) / 100);
};

const getDownPaymentBounds = (price, term) => {
  const total = getInstallmentTotal(price, term, true);
  return {
    total,
    min: normalizeDownPaymentAmount(total * 0.2, total),
    max: total,
  };
};

/** ======================= КАЛЬКУЛЯТОР ======================= */
export default function Calculator() {
  /* переключатели */
  const [hasGuarantor, setHasGuarantor] = useState(true);
  const [hasDown, setHasDown] = useState(false);

  const { maxPrice, maxTerm } = getInstallmentLimits(hasGuarantor, hasDown);

  /* стоимость */
  const [price, setPrice] = useState(50_000);
  const [priceInputValue, setPriceInputValue] = useState("50 000");

  /* срок */
  const [term, setTerm] = useState(3);
  const [termInputValue, setTermInputValue] = useState("3");

  const downPaymentBounds = useMemo(
    () => getDownPaymentBounds(price, term),
    [price, term]
  );
  const downPaymentBaseTotal = downPaymentBounds.total;
  const minimumDownPayment = downPaymentBounds.min;
  const maximumDownPayment = downPaymentBounds.max;

  /* первый взнос */
  const [downPayment, setDownPayment] = useState(0);
  const [downInputValue, setDownInputValue] = useState("0");
  const [downPercent, setDownPercent] = useState(0);
  const [downInfoOpen, setDownInfoOpen] = useState(false);
  const downInfoButtonRef = useRef(null);
  const downInfoPopupRef = useRef(null);
  const downControlOpacity = hasDown ? "" : "opacity-50";

  const priceRef = useRef(price);
  const downPaymentRef = useRef(downPayment);

  useEffect(() => {
    if (!downInfoOpen) return;

    const closeDownInfo = (event) => {
      if (downInfoButtonRef.current?.contains(event.target)) return;
      // На самой подсказке ждём click, чтобы касание не попало в поле под ней.
      if (event.type === "pointerdown" && downInfoPopupRef.current?.contains(event.target)) return;
      setDownInfoOpen(false);
    };

    document.addEventListener("pointerdown", closeDownInfo, true);
    document.addEventListener("click", closeDownInfo, true);
    return () => {
      document.removeEventListener("pointerdown", closeDownInfo, true);
      document.removeEventListener("click", closeDownInfo, true);
    };
  }, [downInfoOpen]);

  useEffect(() => {
    priceRef.current = price;
  }, [price]);

  useEffect(() => {
    downPaymentRef.current = downPayment;
  }, [downPayment]);

  const syncDownPaymentToBounds = useCallback((basePrice, currentTerm) => {
    const { min, max, total } = getDownPaymentBounds(basePrice, currentTerm);
    const nextDown = normalizeDownPaymentAmount(
      clamp(downPaymentRef.current, min, max),
      max
    );

    setDownPayment(nextDown);
    setDownInputValue(new Intl.NumberFormat("ru-RU").format(nextDown));
    setDownPercent(total > 0 ? (nextDown / total) * 100 : 0);
  }, []);

  /* расчёт/WA */
  // Render the same initial quote in the HTML and in the interactive calculator.
  const [data, setData] = useState(() => compute({ price, term, hasGuarantor, hasDown }));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [wa, setWa] = useState("");
  const lastReqId = useRef(0);

  /* модалка */
  const [modalOpen, setModalOpen] = useState(false);
  const [clientName, setClientName] = useState("");
  const [productName, setProductName] = useState("");

  useEffect(() => {
    getWhatsAppNumber().then(setWa).catch(() => {});
  }, []);

  /* === проценты первого взноса === */
  useEffect(() => {
    if (!hasDown || price <= 0) {
      setDownPercent(0);
    } else {
      const p = (downPayment / downPaymentBaseTotal) * 100;
      setDownPercent(clamp(p, 0, 100));
    }
  }, [hasDown, price, downPayment, downPaymentBaseTotal]);

  /* Синхронизация взноса при изменении цены или срока */
  useEffect(() => {
    if (hasDown) {
      syncDownPaymentToBounds(price, term);
    }
  }, [price, term, hasDown, syncDownPaymentToBounds]);

  /** ===== обработчики стоимости ===== */
  const handlePriceInput = (val) => {
    const clean = val.replace(/[^0-9]/g, "");

    if (clean === "") {
      setPriceInputValue("");
      setPrice(5000);

      if (hasDown) {
        syncDownPaymentToBounds(5000, term);
      }
      return;
    }

    const enteredPrice = Number(clean);
    setPriceInputValue(
      enteredPrice > maxPrice ? new Intl.NumberFormat("ru-RU").format(maxPrice) : clean
    );
    setPrice(Math.min(enteredPrice, maxPrice));
  };
  const handlePriceBlur = () => {
    if (priceInputValue === "" || priceInputValue === "0") {
      setPriceInputValue("5 000");
      setPrice(5000);

      if (hasDown) {
        syncDownPaymentToBounds(5000, term);
      }
      return;
    }

    const num = Number(priceInputValue.replace(/\s/g, ""));

    let clamped;
    if (isNaN(num) || num <= 0) {
      clamped = 5000;
    } else if (num < 5000) {
      clamped = 5000;
    } else if (num > maxPrice) {
      clamped = maxPrice;
    } else {
      clamped = num;
    }

    const formatted = new Intl.NumberFormat("ru-RU").format(clamped);

    setPrice(clamped);
    setPriceInputValue(formatted);

    if (hasDown) {
      syncDownPaymentToBounds(clamped, term);
    }
  };

  const handlePriceSlider = (val) => {
    const n = Number(val);
    setPrice(n);
    setPriceInputValue(new Intl.NumberFormat("ru-RU").format(n));

    if (hasDown) {
      syncDownPaymentToBounds(n, term);
    }
  };

  /** ===== обработчики срока ===== */
  const handleTermInput = (val) => {
    const clean = val.replace(/[^0-9]/g, "");
    const enteredTerm = Number(clean);
    setTermInputValue(enteredTerm > maxTerm ? String(maxTerm) : clean);
    setTerm(clean === "" ? 3 : Math.min(enteredTerm, maxTerm));
  };

  const handleTermBlur = () => {
    if (termInputValue === "" || termInputValue === "0") {
      setTerm(3);
      setTermInputValue("3");
      return;
    }

    let num = Number(termInputValue);

    if (isNaN(num) || num <= 0) {
      num = 3;
    } else if (num < 3) {
      num = 3;
    } else if (num > maxTerm) {
      num = maxTerm;
    }

    setTerm(num);
    setTermInputValue(String(num));
  };

  const handleTermSlider = (val) => {
    const n = Number(val);
    setTerm(n);
    setTermInputValue(n.toString());
  };
  /** ===== обработчики взноса (₽) ===== */
  const handleDownInput = (val) => {
    if (!hasDown) return;

    const clean = val.replace(/[^0-9]/g, "");
    setDownInputValue(clean);

    if (clean !== "") {
      const amount = Number(clean);
      setDownPayment(amount);
    }
  };

  const handleDownBlur = () => {
    if (!hasDown) return;

    const amount = Number(String(downInputValue).replace(/\s/g, ""));
    const { min, max, total } = getDownPaymentBounds(priceRef.current, term);

    let clamped;
    if (isNaN(amount) || amount <= 0) {
      clamped = min;
    } else if (amount < min) {
      clamped = min;
    } else if (amount > max) {
      clamped = max;
    } else {
      clamped = amount;
    }
    clamped = normalizeDownPaymentAmount(clamped, max);

    setDownPayment(clamped);
    setDownInputValue(new Intl.NumberFormat("ru-RU").format(clamped));
    setDownPercent(total > 0 ? (clamped / total) * 100 : 0);
  };

  /** ===== обработчик процентов (%) ===== */
  const handleDownPercentInput = (val) => {
    if (!hasDown) return;

    const clean = val.replace(/[^0-9]/g, "");
    setDownPercent(clean);

    if (clean !== "") {
      const p = Number(clean);
      const rub = (downPaymentBaseTotal * p) / 100;
      setDownPayment(rub);
      setDownInputValue(new Intl.NumberFormat("ru-RU").format(rub));
    }
  };

  const handleDownPercentBlur = () => {
    if (!hasDown) return;

    const rawPercent = Number(downPercent);
    const clampedPercent = clamp(
      Number.isFinite(rawPercent) ? rawPercent : 0,
      20,
      100
    );
    const rub = normalizeDownPaymentAmount(
      (downPaymentBaseTotal * clampedPercent) / 100,
      downPaymentBaseTotal
    );

    setDownPercent(
      downPaymentBaseTotal > 0 ? (rub / downPaymentBaseTotal) * 100 : 0
    );
    setDownPayment(rub);
    setDownInputValue(new Intl.NumberFormat("ru-RU").format(rub));
  };

  /** ===== переключатели ===== */
  const changeOptions = (nextGuarantor, downSelected) => {
    const nextDown = !nextGuarantor || downSelected;
    const limits = getInstallmentLimits(nextGuarantor, nextDown);
    const nextPrice = Math.min(price, limits.maxPrice);
    const nextTerm = Math.min(term, limits.maxTerm);

    setHasGuarantor(nextGuarantor);
    setHasDown(nextDown);
    setPrice(nextPrice);
    setPriceInputValue(new Intl.NumberFormat("ru-RU").format(nextPrice));
    setTerm(nextTerm);
    setTermInputValue(String(nextTerm));

    if (nextDown) {
      syncDownPaymentToBounds(nextPrice, nextTerm);
    } else {
      setDownPayment(0);
      setDownInputValue("0");
      setDownPercent(0);
    }
  };
  /** ===== запрос расчёта ===== */
  const doCalc = useCallback(async () => {
    const reqId = ++lastReqId.current;
    setError("");
    setLoading(true);
    try {
      const payload = {
        price,
        term,
        hasGuarantor,
        hasDown,
        downPercent: Number(downPercent) || 0,
        downPayment: hasDown ? downPayment : 0,
      };

      const [res] = await Promise.all([
        sendCalc(payload),
        new Promise((resolve) => setTimeout(resolve, 300)),
      ]);

      if (reqId === lastReqId.current) {
        setData(res);
        setLoading(false);
      }
    } catch (e) {
      if (reqId === lastReqId.current) {
        setError(e?.message || "Ошибка расчёта");
        setData(null);
        setLoading(false);
      }
    }
  }, [
    price,
    term,
    hasGuarantor,
    hasDown,
    downPercent,
    downPayment,
  ]);

  useEffect(() => {
    doCalc();
  }, [doCalc]);

  /** ===== валидация ===== */
  const validateInputs = () => {
    const errors = [];

    if (price < 5000) {
      errors.push("Минимальная стоимость товара — 5 000 ₽");
    }
    if (price > maxPrice) {
      errors.push(`Максимальная стоимость товара — ${fmtRub(maxPrice)}`);
    }

    if (term < 3) {
      errors.push("Минимальный срок рассрочки — 3 месяца");
    }
    if (term > maxTerm) {
      errors.push(`Максимальный срок рассрочки — ${maxTerm} месяцев`);
    }

    if (!hasGuarantor && !hasDown) {
      errors.push("Без поручителя нужен первый взнос");
    }

    if (hasDown) {
      if (downPayment < minimumDownPayment) {
        errors.push("Минимальный первый взнос — 20% от общей суммы рассрочки");
      }
      if (downPayment > maximumDownPayment) {
        errors.push("Первый взнос не может превышать общую сумму рассрочки");
      }
    }

    return errors;
  };

  const inputErrors = validateInputs();
  const hasValidationErrors = inputErrors.length > 0;
  const monthlyOverpay = useMemo(() => {
    if (!data) return 0;
    return Number(data.totalMarkup) / (term || 1); // БЕЗ округления
  }, [data, term]);

  /** ===== отправка WA ===== */
  const sendWA = () => {
    if (!data) return alert("Сначала рассчитайте рассрочку");
    if (!clientName || !productName)
      return alert("Введите данные в форме заявки");
    const msg = [
      " *Новая заявка на рассрочку*",
      ` *Имя клиента:* ${clientName}`,
      ` *Товар:* ${productName}`,
      ` *Стоимость товара:* ${fmtRub(price)}`,
      `*Первоначальный взнос:* ${hasDown ? fmtRub(downPayment) : "Нет"}`,
      ` *Срок:* ${term} мес.`,
      ` *Поручитель:* ${hasGuarantor ? "Есть" : "Нет"}`,
      "",
      ` *Ежемесячный платёж:* ${fmtRub(data.monthlyPayment)}`,
      ` *Общая сумма рассрочки:* ${fmtRub(data.total)}`,
    ].join("\n");
    window.open(
      `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`,
      "_blank"
    );
    setModalOpen(false);
  };

  const updateSliderFill = (slider, value, min, max) => {
    const percentage = ((value - min) / (max - min)) * 100;
    slider.style.background = `linear-gradient(to right, ${LOGO_MID} 0%, ${LOGO_MID} ${percentage}%, #e5e7eb ${percentage}%, #e5e7eb 100%)`;
  };

  useEffect(() => {
    const sliders = document.querySelectorAll(".sber-range");
    sliders.forEach((slider) => {
      const value = slider.value;
      updateSliderFill(slider, value, slider.min, slider.max);
    });
  }, [price, term, downPayment, maxPrice, maxTerm]);


  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#f6f7fb]">
      <style>{`
        .sber-range {
          -webkit-appearance: none;
          width: 100%;
          height: 8px;
          border-radius: 9999px;
          background: #e5e7eb;
          outline: none;
          position: relative;
        }

        .sber-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: ${LOGO_MID};
          border: 3px solid white;
          box-shadow: 0 0 0 1px ${LOGO_MID};
          cursor: pointer;
          position: relative;
        }
        .sber-range::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: ${LOGO_MID};
          border: 3px solid white;
          box-shadow: 0 0 0 1px ${LOGO_MID};
          cursor: pointer;
          transform: translateY(-50%);
        }
        .sber-range.marks-4 {
          background-image:
            linear-gradient(#e5e7eb,#e5e7eb),
            repeating-linear-gradient(to right, transparent, transparent calc(25% - 1px), #d1d5db 0, #d1d5db calc(25% + 1px));
          background-size: 100% 8px, 100% 2px;
          background-position: 0 0, 0 6px;
          background-repeat: no-repeat;
        }
        .pill {
          background: #f4f6f8;
          border: 1px solid #d6dbe0;
          border-radius: 14px;
          padding: 10px 14px;
          min-width: 130px;
          text-align: center;
          font-weight: 600;
          color: #223042;
        }
        .pill-input {
          background: #f4f6f8;
          border: 1px solid #d6dbe0;
          border-radius: 14px;
          padding: 10px 14px;
          min-width: 130px;
          text-align: center;
          font-weight: 600;
          color: #223042;
          outline: none;
        }
        .pill-input:focus {
          border-color: ${LOGO_MID};
          box-shadow: 0 0 0 2px ${LOGO_MID}33;
        }
        .pill-input-percent {
          background: #f4f6f8;
          border: 1px солid #d6dbe0;
          border-radius: 14px;
          padding: 10px 14px;
          text-align: center;
          font-weight: 600;
          color: #223042;
          outline: none;
          -moz-appearance: textfield;
        }
        .pill-input-percent::-webkit-outer-spin-button,
        .pill-input-percent::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .pill-input-percent:focus {
          border-color: ${LOGO_MID};
          box-shadow: 0 0 0 2px ${LOGO_MID}33;
        }
        .pill-input:disabled,
        .pill-input[readonly] {
          background: #f4f6f8;
          color: #223042;
          cursor: default;
          opacity: 1;
        }
        .pill-input-percent:disabled,
        .pill-input-percent[readonly] {
          background: #f4f6f8;
          color: #223042;
          cursor: default;
          opacity: 1;
        }
        .pill-input-percent-small {
          background: #f4f6f8;
          border: 1px solid #d6dbe0;
          border-radius: 14px;
          padding: 10px 14px;
          min-width: 85px;
          text-align: center;
          font-weight: 600;
          color: #223042;
          outline: none;
          -moz-appearance: textfield;
        }
        .pill-input-percent-small::-webkit-outer-spin-button,
        .pill-input-percent-small::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .pill-input-percent-small:focus {
          border-color: ${LOGO_MID};
          box-shadow: 0 0 0 2px ${LOGO_MID}33;
        }
        .pill-input-percent-small:disabled,
        .pill-input-percent-small[readonly] {
          background: #f4f6f8;
          color: #223042;
          cursor: default;
          opacity: 1;
        }
        .option-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 10px 12px;
          height: 48px;
          border-radius: 12px;
          border: 1px solid #e5e7eb;
          background: white;
          color: ${LOGO_MID};
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          user-select: none;
          text-align: center;
          font-size: 14px;
        }
        @media (min-width: 768px) {
          .option-button {
            gap: 8px;
            padding: 12px 20px;
            font-size: 16px;
          }
        }
        .option-button:hover {
          border-color: #d1d5db;
        }
        .option-button.active {
          background: linear-gradient(135deg, ${LOGO_BLUE} 0%, ${LOGO_GREEN} 100%);
          color: white;
          border-color: ${LOGO_MID};
        }
        @media (min-width: 768px) {
          .input-fixed-desktop {
            width: 224px !important;
          }
          .container-fixed-desktop {
            width: 224px !important;
          }
        }
      `}</style>

      <div className="container mx-auto px-6 py-4">
        {/* заголовок */}
        <div className="mb-6">
          <h1
            className="text-3xl md:text-3xl font-semibold mb-2"
            style={{ color: "#223042" }}
          >
            Калькулятор рассрочки
          </h1>
          <p className="text-gray-600">
            Укажите цену товара и срок. Сравните ежемесячный платёж и итоговую стоимость с первым взносом и без него.
          </p>
        </div>

        <InstallmentLimits className="-mx-3 mb-6 sm:mx-0 lg:hidden" />

          {/* селекторы опций */}
          <div className="grid grid-cols-2 gap-3 mb-8 sm:flex sm:flex-wrap">
            <button
              onClick={() => changeOptions(hasGuarantor, !hasDown)}
              aria-pressed={hasDown}
              disabled={!hasGuarantor}
              className={`option-button ${hasDown ? "active" : ""} ${
                !hasGuarantor ? "opacity-70 cursor-not-allowed" : ""
              }`}
            >
              <span style={{ fontSize: "20px", fontWeight: "300" }}>₽</span>
              Первый взнос
            </button>

            <button
              onClick={() => changeOptions(!hasGuarantor, hasDown)}
              aria-pressed={hasGuarantor}
              className={`option-button ${hasGuarantor ? "active" : ""}`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M20 21V19C20 17.9391 19.5786 16.9217 18.8284 16.1716C18.0783 15.4214 17.0609 15 16 15H8C6.93913 15 5.92172 15.4214 5.17157 16.1716C4.42143 16.9217 4 17.9391 4 19V21"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx="12"
                  cy="7"
                  r="4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Поручитель
            </button>
          </div>

        {/* две колонки: слева контролы, справа карточка */}
        <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-6">
          {/* левая часть */}
          <div className="space-y-18">

            {/* Стоимость */}
            <section>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
                <h3 className="text-lg font-semibold text-[#223042] mb-2 md:mb-0">
                  Стоимость товара
                </h3>

                <input
                  type="text"
                  value={priceInputValue}
                  onFocus={() => {
                    if (
                      priceInputValue === "5000" ||
                      priceInputValue === "5 000" ||
                      priceInputValue === "5 000 ₽"
                    ) {
                      setPriceInputValue("");
                    }
                  }}
                  onChange={(e) => handlePriceInput(e.target.value)}
                  onBlur={handlePriceBlur}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handlePriceBlur();
                      e.target.blur();
                    }
                  }}
                  className="pill-input w-full input-fixed-desktop"
                  placeholder=""
                />
              </div>

              <div className="mb-4">
                {/* При смене max браузер сам сдвигает ползунок. Новый key синхронизирует его с React. */}
                <input
                  key={maxPrice}
                  className="sber-range marks-4"
                  type="range"
                  min={5000}
                  max={maxPrice}
                  step={1000}
                  value={clamp(price, 5000, maxPrice)}
                  onChange={(e) => {
                    handlePriceSlider(e.target.value);
                    updateSliderFill(e.target, e.target.value, 5000, maxPrice);
                  }}
                />
              </div>

              <div className="relative mx-1 sm:mx-6 overflow-visible">
                <div className="relative w-full">
                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{ left: "0%", transform: "translateX(0%)" }}
                  >
                    5 000 ₽
                  </span>
                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{
                      left: "50%",
                      transform: "translateX(-50%)",
                    }}
                  >
                    {new Intl.NumberFormat("ru-RU").format(
                      Math.round(5000 + (maxPrice - 5000) * 0.5)
                    )}{" "}
                    ₽
                  </span>
                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{
                      left: "100%",
                      transform: "translateX(-100%)",
                    }}
                  >
                    {new Intl.NumberFormat("ru-RU").format(maxPrice)} ₽
                  </span>
                </div>
              </div>
            </section>

            {/* Срок договора */}
            <section>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
                <h3 className="text-lg font-semibold text-[#223042] mb-2 md:mb-0">
                  Срок рассрочки
                </h3>
                <input
                  type="text"
                  value={termInputValue}
                  onFocus={() => {
                    if (termInputValue === "0" || termInputValue === "3") {
                      setTermInputValue("");
                    }
                  }}
                  onChange={(e) => handleTermInput(e.target.value)}
                  onBlur={handleTermBlur}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleTermBlur();
                      e.target.blur();
                    }
                  }}
                  className="pill-input w-full input-fixed-desktop"
                  placeholder=""
                />
              </div>

              <div className="mb-4">
                <input
                  key={maxTerm}
                  className="sber-range marks-4"
                  type="range"
                  min={3}
                  max={maxTerm}
                  step={1}
                  value={term}
                  onChange={(e) => {
                    handleTermSlider(e.target.value);
                    updateSliderFill(e.target, e.target.value, 3, maxTerm);
                  }}
                />
              </div>

              <div className="relative mx-1 sm:mx-6 overflow-visible">
                <div className="relative w-full">
                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{ left: "0%", transform: "translateX(0%)" }}
                  >
                    3 мес.
                  </span>
                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{
                      left: "50%",
                      transform: "translateX(-50%)",
                    }}
                  >
                    {Math.round(3 + (maxTerm - 3) * 0.5)} мес.
                  </span>
                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{
                      left: "100%",
                      transform: "translateX(-100%)",
                    }}
                  >
                    {maxTerm} мес.
                  </span>
                </div>
              </div>
            </section>

            {/* Первый взнос */}
            <section className="mb-8">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
                <div className="relative mb-2 flex items-center gap-1 md:mb-0">
                  <h3 className={`text-lg font-semibold text-[#223042] ${downControlOpacity}`}>
                    Первоначальный взнос
                  </h3>
                  <button
                    ref={downInfoButtonRef}
                    type="button"
                    onClick={() => setDownInfoOpen((isOpen) => !isOpen)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setDownInfoOpen(false);
                    }}
                    className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#087567] transition-colors hover:bg-[#e1f4ef] aria-expanded:bg-[#d6f1e9] focus-visible:outline-2 focus-visible:outline-[#087567]"
                    aria-label="Пояснение о первоначальном взносе"
                    aria-expanded={downInfoOpen}
                    aria-controls="down-payment-info"
                  >
                    <TbInfoCircle size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  {downInfoOpen && (
                    <div
                      ref={downInfoPopupRef}
                      id="down-payment-info"
                      className="absolute left-0 top-full z-20 mt-2 w-[min(320px,calc(100vw-3rem))] rounded-xl border border-[#b7dfd4] bg-white p-3 text-sm font-medium leading-snug text-[#223042] shadow-lg"
                      role="status"
                    >
                      Чем выше первоначальный взнос, тем ниже торговая наценка.
                    </div>
                  )}
                </div>

                <div className={`flex items-center gap-3 w-full container-fixed-desktop ${downControlOpacity}`}>
                  {/* ₽ ручной ввод */}
                  <input
                    type="text"
                    value={hasDown ? downInputValue : "0"}
                    onFocus={() => {
                      if (!hasDown) return;
                      if (downInputValue === "0" || downInputValue === "0 ₽") {
                        setDownInputValue("");
                      }
                    }}
                    onChange={(e) => handleDownInput(e.target.value)}
                    onBlur={handleDownBlur}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleDownBlur();
                        e.target.blur();
                      }
                    }}
                    className="pill-input flex-1"
                    style={{ flexBasis: "60%" }}
                    placeholder=""
                    disabled={!hasDown}
                    readOnly={!hasDown}
                  />

                  {/* % ввод */}
                  <div
                    className="relative flex-1"
                    style={{ flexBasis: "40%" }}
                  >
                    <input
                      type="text"
                      value={
                        hasDown
                          ? downPercent === ""
                            ? ""
                            : Math.trunc(Number(downPercent) || 0)
                          : "0"
                      }
                      onFocus={() => {
                        if (!hasDown) return;
                        if (Number(downPercent) === 0) setDownPercent("");
                      }}
                      onChange={(e) => handleDownPercentInput(e.target.value)}
                      onBlur={handleDownPercentBlur}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleDownPercentBlur();
                          e.target.blur();
                        }
                      }}
                      className="pill-input-percent-small w-full"
                      placeholder=""
                      disabled={!hasDown}
                      readOnly={!hasDown}
                    />
                    <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#223042] font-semibold pointer-events-none">
                      %
                    </span>
                  </div>
                </div>
              </div>

              {/* слайдер */}
              <div className={`mb-4 ${downControlOpacity}`}>
                <input
                  className="sber-range marks-4"
                  type="range"
                  min={minimumDownPayment}
                  max={maximumDownPayment}
                  step={500}
                  value={
                    hasDown
                      ? clamp(downPayment, minimumDownPayment, maximumDownPayment)
                      : minimumDownPayment
                  }
                  onChange={(e) => {
                    if (!hasDown) return;

                    const val = Number(e.target.value);
                    setDownPayment(val);
                    setDownPercent(
                      downPaymentBaseTotal > 0
                        ? (val / downPaymentBaseTotal) * 100
                        : 0
                    );
                    setDownInputValue(
                      new Intl.NumberFormat("ru-RU").format(val)
                    );

                    updateSliderFill(
                      e.target,
                      val,
                      minimumDownPayment,
                      maximumDownPayment
                    );
                  }}
                  disabled={!hasDown}
                />
              </div>

              {/* деления */}
              <div className={`relative mx-1 sm:mx-6 overflow-visible ${downControlOpacity}`}>
                <div className="relative w-full">
                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{ left: "0%", transform: "translateX(0%)" }}
                  >
                    {new Intl.NumberFormat("ru-RU").format(
                      Math.round(minimumDownPayment)
                    )}{" "}
                    ₽
                  </span>

                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{ left: "50%", transform: "translateX(-50%)" }}
                  >
                    {new Intl.NumberFormat("ru-RU").format(
                      Math.round(downPaymentBaseTotal * 0.6)
                    )}{" "}
                    ₽
                  </span>

                  <span
                    className="absolute text-gray-500 text-sm whitespace-nowrap"
                    style={{ left: "100%", transform: "translateX(-100%)" }}
                  >
                    {new Intl.NumberFormat("ru-RU").format(
                      Math.round(maximumDownPayment)
                    )}{" "}
                    ₽
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* правая карточка с расчётом */}
          <aside className="lg:sticky lg:top-4 h-fit space-y-4">
            <InstallmentLimits className="hidden lg:block" />

            {/* карточка с расчётом */}
            <div
              className={`relative bg-white rounded-2xl shadow-sm border border-gray-200 p-5 ${
                loading ? "opacity-80" : ""
              }`}
            >
              {/* Loading Overlay */}
              {loading && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] rounded-2xl flex items-center justify-center z-10">
                  <div className="flex items-center space-x-3">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2d9f8a]"></div>
                    <span className="text-gray-600 font-medium">
                      Расчёт...
                    </span>
                  </div>
                </div>
              )}

              {hasValidationErrors ? (
                <>
                  <div className="text-gray-500 text-sm mb-2">
                    Проверьте введенные данные:
                  </div>
                  <div className="space-y-3 mb-6">
                    {inputErrors.map((error, index) => (
                      <div
                        key={index}
                        className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg"
                      >
                        <svg
                          className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        <span className="text-red-700 text-sm">{error}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-gray-500 text-sm mb-2">
                    Ежемесячный платёж:
                  </div>
                  <div className="text-3xl lg:text-4xl font-bold mb-4 text-[#223042]">
                    {data ? fmtRub(data.monthlyPayment) : "—"}
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:gap-6 text-sm mb-6">
                    <InfoRow
                      label="Общая сумма рассрочки:"
                      value={data ? fmtRub(data.total) : "—"}
                    />
                    <InfoRow
                      label="Торговая наценка в месяц:"
                      value={data ? fmtRub(monthlyOverpay) : "—"}
                    />
                  </div>
                </>
              )}

              <button
                onClick={() => setModalOpen(true)}
                disabled={loading || !data || hasValidationErrors}
                className={`w-full rounded-full py-3 font-semibold transition shadow-sm mb-3 ${
                  loading || !data || hasValidationErrors
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                    : "text-white"
                }`}
                style={
                  loading || !data || hasValidationErrors
                    ? {}
                    : {
                        background: `linear-gradient(135deg, ${LOGO_BLUE} 0%, ${LOGO_GREEN} 100%)`,
                      }
                }
                onMouseOver={
                  loading || !data || hasValidationErrors
                    ? undefined
                    : (e) =>
                        (e.currentTarget.style.background = `linear-gradient(135deg, ${LOGO_BLUE_HOVER} 0%, #5BA394 100%)`)
                }
                onMouseOut={
                  loading || !data || hasValidationErrors
                    ? undefined
                    : (e) =>
                        (e.currentTarget.style.background = `linear-gradient(135deg, ${LOGO_BLUE} 0%, ${LOGO_GREEN} 100%)`)
                }
              >
                {loading ? "Расчёт..." : "Оформить рассрочку"}
              </button>

              <p className="text-xs text-gray-500 leading-snug">
                Стоимость товара и приведенные расчеты через калькулятор
                являются предварительными. Для точного определения условий
                договора, пожалуйста, обратитесь на рабочий номер.
              </p>

              {error && (
                <p className="text-red-500 text-sm mt-3">{error}</p>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* модалка */}
      {modalOpen && (
        <ModalForm
          onClose={() => setModalOpen(false)}
          clientName={clientName}
          setClientName={setClientName}
          productName={productName}
          setProductName={setProductName}
          onSubmit={sendWA}
        />
      )}

      <ContactSection />
    </div>
  );
}

/** ===== вспомогательные ===== */
function InstallmentLimits({ className }) {
  const guarantorOnly = getInstallmentLimits(true, false);
  const guarantorWithDown = getInstallmentLimits(true, true);
  const downOnly = getInstallmentLimits(false, true);

  return (
    <div
      className={`rounded-2xl border px-4 py-5 max-[390px]:px-3 ${className}`}
      style={{ backgroundColor: INFO_BLUE_BG, borderColor: INFO_BLUE }}
    >
      <div className="flex items-start gap-2 sm:gap-3">
        <TbBulb
          className="-mt-px size-5 shrink-0 max-[360px]:hidden sm:size-6"
          style={{ color: INFO_BLUE }}
          aria-hidden="true"
        />
        <div className="@container min-w-0 flex-1">
          <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-[0.4em] gap-y-3 text-[min(3.9cqi,0.875rem)] font-medium text-[#1761a0] whitespace-nowrap tabular-nums @max-[375px]:tracking-[-0.02em]">
            <dt>Без поручителя</dt>
            <dd className="text-right font-bold">{fmtRub(downOnly.maxPrice)}</dd>
            <dt>Поручитель без первого взноса</dt>
            <dd className="text-right font-bold">{fmtRub(guarantorOnly.maxPrice)}</dd>
            <dt>Поручитель и первоначальный взнос</dt>
            <dd className="text-right font-bold">{fmtRub(guarantorWithDown.maxPrice)}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col wrap-anywhere">
      <span className="text-gray-500">{label}</span>
      <span className="font-semibold text-[#223042] text-base">
        {value}
      </span>
    </div>
  );
}
