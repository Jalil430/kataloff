import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { TbLogout } from "react-icons/tb";
import { normalizeName, readPersonalLink } from "../lib/personalLink.js";
import { forgetLookup, rememberLookup, restoreLookup } from "../lib/rememberLookup.js";
import ContactSection from "./ContactSection.jsx";

const SUMMARY_FIELDS = [
  "total_installments",
  "total_amount",
  "total_paid",
  "total_remaining",
  "total_overdue",
];

// Ask one FinPay company (identified by its API key) for the installment.
// Resolves to { ok: true, json } or { ok: false, status, message }.
async function lookupWithKey(apiUrl, key, number, name, signal) {
  try {
    const res = await fetch(
      `${apiUrl}/installments/search?installment_number=${encodeURIComponent(
        number
      )}&client_name=${encodeURIComponent(name)}`,
      { signal, cache: "no-store", headers: { "X-API-Key": key, "Content-Type": "application/json" } }
    );
    if (res.ok) {
      const json = await res.json();
      return { ok: true, json };
    }
    let message = "";
    try {
      const body = await res.json();
      message =
        body?.error?.message ||
        body?.message ||
        (typeof body?.error === "string" ? body.error : "");
    } catch {
      message = "";
    }
    return { ok: false, status: res.status, message };
  } catch {
    return { ok: false, status: 0, message: "" };
  }
}

// Two companies, two keys: results from every company that knows the client
// are merged into one response (summary totals are added up).
function mergeResults(found) {
  const [first, ...rest] = found;
  const merged = {
    client: first.client,
    summary: { ...first.summary },
    installments: [...(first.installments || [])],
  };
  for (const item of rest) {
    for (const field of SUMMARY_FIELDS) {
      merged.summary[field] =
        (merged.summary[field] || 0) + (item.summary?.[field] || 0);
    }
    merged.installments.push(...(item.installments || []));
  }
  return merged;
}

function errorFor(failures) {
  const statuses = failures.map((f) => f.status);
  const pick = statuses.includes(400)
    ? failures.find((f) => f.status === 400)
    : statuses.every((st) => st === 404)
    ? failures[0]
    : failures.find((f) => f.status !== 404);
  if (pick.message) return pick.message;
  if (pick.status === 404)
    return "Рассрочка не найдена. Проверьте номер рассрочки и ФИО клиента.";
  if (pick.status === 400)
    return "Неверные данные. Проверьте правильность введенной информации.";
  if (pick.status === 401 || pick.status === 403)
    return "Ошибка авторизации. Обратитесь к администратору.";
  if (pick.status >= 500) return "Ошибка сервера. Попробуйте позже.";
  return "Не удалось получить данные. Проверьте введенную информацию.";
}

async function findInstallments({ name, number }, signal) {
  const API_URL = (
    import.meta.env.VITE_FINPAY_API_URL ||
    import.meta.env.VITE_API_URL ||
    ""
  ).replace(/\/+$/, "");
  // Personal FinPay API keys (fpk_...), one per company, each with only the
  // "installments:public_lookup" permission. VITE_FINPAY_LOOKUP_KEYS takes a
  // comma-separated list; the single-key and legacy-token variables still work.
  const KEYS = (
    import.meta.env.VITE_FINPAY_LOOKUP_KEYS ||
    import.meta.env.VITE_FINPAY_LOOKUP_KEY ||
    import.meta.env.VITE_FINPAY_LOOKUP_TOKEN ||
    ""
  )
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);

  if (!API_URL || KEYS.length === 0) {
    throw new Error("Поиск рассрочек временно недоступен.");
  }

  const results = await Promise.all(
    KEYS.map((key) =>
      lookupWithKey(API_URL, key, number, name, signal)
    )
  );
  const found = results
    .filter((r) => r.ok && r.json?.installments?.length > 0)
    .map((r) => r.json);

  if (found.length === 0) {
    const failures = results.filter((r) => !r.ok);
    if (failures.length === 0)
      throw new Error("Рассрочки не найдены для указанного клиента");
    throw new Error(errorFor(failures));
  }

  return mergeResults(found);
}

export default function ClientSearch() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [incoming, setIncoming] = useState("");
  const fromLink = new URLSearchParams(search).has("data");

  useEffect(() => {
    if (!fromLink) return;
    setIncoming(search);
    navigate("/check", { replace: true });
  }, [fromLink, navigate, search]);

  // Unmount the previous result before processing a new link, even a malformed one.
  if (fromLink) return null;
  return <LookupScreen initialQuery={incoming} clearIncoming={setIncoming} />;
}

function LookupScreen({ initialQuery, clearIncoming }) {
  const [query] = useState(initialQuery);
  const [fio, setFio] = useState("");
  const [installmentNumber, setInstallmentNumber] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [openIndexes, setOpenIndexes] = useState(new Set());
  const [personal, setPersonal] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const active = useRef(null);
  const channel = useRef(null);
  const canSearch = !loading && fio.trim() !== "" && installmentNumber !== "";

  const reset = useCallback(() => {
    active.current?.abort();
    setPersonal(null);
    setInitializing(false);
    setLoading(false);
    setFio("");
    setInstallmentNumber("");
    setError("");
    setData(null);
    setOpenIndexes(new Set());
  }, []);

  const logout = useCallback(async () => {
    reset();
    // Keep the search form hidden until the saved lookup has been deleted.
    setInitializing(true);
    channel.current?.postMessage("reset");
    try {
      await forgetLookup();
    } catch {
      setError("Не удалось удалить данные. Очистите данные сайта в настройках браузера.");
    } finally {
      setInitializing(false);
    }
  }, [reset]);

  const search = useCallback(async (fields, fromLink = false) => {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setLoading(true);
    setError("");
    setData(null);
    setOpenIndexes(new Set());
    try {
      const results = await findInstallments(fields, request.signal);
      if (request.signal.aborted) return;
      setData(results);
      if (fromLink) {
        const expires = await rememberLookup(fields, request.signal).catch(() => null);
        if (!request.signal.aborted) {
          setPersonal({ ...fields, expires, temporary: !expires });
          if (expires) channel.current?.postMessage("reset");
        }
      }
    } catch (e) {
      if (!request.signal.aborted) setError(e.message || "Произошла ошибка");
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(query);
    const fromLink = params.has("data");
    clearIncoming("");
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("kataloff-lookup");
      channel.current.onmessage = reset;
    }
    const init = new AbortController();
    active.current = init;
    async function start() {
      let fields;
      if (fromLink) {
        channel.current?.postMessage("reset");
        await forgetLookup().catch(() => {});
        fields = params.getAll("data").length === 1 && readPersonalLink(params.get("data"));
      } else {
        fields = await restoreLookup().catch(() => null);
      }
      if (init.signal.aborted) return;
      setInitializing(false);
      if (!fields) {
        if (fromLink) setError("Ссылка повреждена. Скопируйте её целиком или введите данные вручную.");
        return;
      }
      setPersonal(fields);
      setFio(fields.name);
      setInstallmentNumber(fields.number);
      search(fields, fromLink);
    }
    const timer = setTimeout(start, 0);
    return () => {
      clearTimeout(timer);
      active.current?.abort();
      channel.current?.close();
    };
  }, [query, clearIncoming, reset, search]);

  useEffect(() => {
    if (!personal?.expires) return;
    const checkExpiry = () => {
      if (Date.now() >= personal.expires) logout();
    };
    const timer = setInterval(checkExpiry, 60000);
    window.addEventListener("pageshow", checkExpiry);
    document.addEventListener("visibilitychange", checkExpiry);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", checkExpiry);
      document.removeEventListener("visibilitychange", checkExpiry);
    };
  }, [personal, logout]);

  function searchInstallments(event) {
    event.preventDefault();
    if (canSearch) search({ name: normalizeName(fio), number: installmentNumber });
  }

  // === СТИЛИ ДЛЯ СТАТУСОВ ===
  const getStatusStyle = (status) => {
    const s = status.toLowerCase().trim();

    if (s.includes("оплач")) return "bg-green-50 text-green-500 border border-green-300";
    if (s.includes("просроч")) return "bg-red-50 text-red-400 border border-red-300";
    if (s.includes("к оплате")) return "bg-orange-50 text-orange-400 border border-orange-300";
    if (s.includes("предстоящ") || s.includes("текущ"))
      return "bg-blue-50 text-blue-400 border border-blue-300";

    return "bg-gray-50 text-gray-400 border border-gray-300";
  };

  const capitalizeFirst = (str) =>
    str.charAt(0).toUpperCase() + str.slice(1);

  const getPaymentName = (payment) => {
    if (payment.payment_number === 0) return "Первый взнос";
    return `Месяц ${payment.payment_number}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    const date = new Date(dateStr);
    return date.toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
  };

  // === РАСЧЕТ СТАТУСА РАССРОЧКИ ===
  const getInstallmentStatus = (installment) => {
    if (!installment.payments || installment.payments.length === 0) {
      return installment.payment_status; // fallback to backend status
    }

    const today = new Date().toISOString().split("T")[0];
    
    // Check if all payments are paid
    const allPaid = installment.payments.every(payment => payment.is_paid);
    if (allPaid) {
      return "Оплачено";
    }

    // Check for overdue payments
    const hasOverdue = installment.payments.some(payment => 
      !payment.is_paid && new Date(payment.due_date) < new Date(today)
    );
    if (hasOverdue) {
      return "Просрочено";
    }

    // Check for payments due today
    const hasDueToday = installment.payments.some(payment =>
      !payment.is_paid && new Date(payment.due_date).toDateString() === new Date(today).toDateString()
    );
    if (hasDueToday) {
      return "К оплате";
    }

    // Otherwise it's upcoming
    return "Предстоящий";
  };

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#f6f7fb]">
      <div className="container mx-auto px-6 py-4">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl md:text-3xl font-semibold mb-2 text-[#223042]">
            Мои рассрочки
          </h1>
        </div>

        {initializing ? (
          <p role="status" className="mb-6 text-[#506171]">Проверяем данные…</p>
        ) : personal ? (
          <section className="mb-6 rounded-2xl border border-[#bfdfd9] bg-[#edfaf6] p-4 text-[#223042]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="min-w-0 flex-1 basis-52 text-sm leading-relaxed">
                {loading ? "Ищем ваши рассрочки…" : personal.expires
                  ? "Вход сохранён до " + formatDate(personal.expires)
                  : personal.temporary
                  ? "Сохранить вход не удалось. В следующий раз откройте ссылку снова."
                  : "Поиск по персональной ссылке"}
              </p>
              <button type="button" onClick={logout}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#b9d8d2] bg-white px-4 font-semibold text-[#087567] hover:bg-[#f8fffc]">
                <TbLogout aria-hidden="true" size={18} /> Выйти
              </button>
            </div>
            {error && (
              <div role="alert" className="mt-3 text-sm text-red-700">
                <p>{error}</p>
                <button type="button" className="mt-2 cursor-pointer font-semibold underline"
                  onClick={() => search(personal, !personal.expires)}>Повторить поиск</button>
                <button type="button" className="mt-2 ml-4 cursor-pointer font-semibold underline"
                  onClick={logout}>Ввести вручную</button>
              </div>
            )}
          </section>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
            <h3 className="text-lg font-semibold text-[#223042] mb-4">
              Поиск рассрочек
            </h3>

            <form onSubmit={searchInstallments} className="flex flex-col md:flex-row gap-4 mb-4">
              <input
                type="text"
                aria-label="Фамилия Имя Отчество"
                placeholder="Фамилия Имя Отчество"
                value={fio}
                onChange={(e) => setFio(e.target.value)}
                className="flex-1 p-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#2d9f8a]"
              />

              <input
                type="text"
                inputMode="numeric"
                aria-label="Номер рассрочки"
                placeholder="Номер рассрочки"
                value={installmentNumber}
                onChange={(e) => {
                  const value = e.target.value.replace(/\s/g, "");
                  if (/^\d*$/.test(value)) setInstallmentNumber(value);
                }}
                className="flex-1 p-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#2d9f8a]"
              />

              <button
                type="submit"
                disabled={!canSearch}
                className={`px-10 py-3 rounded-full font-semibold transition-all ${
                  !canSearch
                    ? "bg-gray-300 text-gray-500"
                    : "bg-gradient-to-r from-[#043c6f] to-[#5bc5a7] text-white hover:scale-105"
                }`}
              >
                {loading ? "Поиск..." : "Найти"}
              </button>
            </form>

            {error && (
              <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl">
                <p className="text-red-700 font-medium">{error}</p>
              </div>
            )}
          </div>
        )}

        {/* CLIENT INFO CARD */}
        {data && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
            <h3 className="text-lg font-semibold text-[#223042] mb-4">
              Информация о клиенте
            </h3>

            <div className="grid grid-cols-2 md:grid-cols-15 gap-6 text-sm">
              <div className="flex flex-col md:col-span-5">
                <span className="text-gray-500">Имя:</span>
                <span className="font-semibold text-[#223042] text-base">
                  {data.client.name}
                </span>
              </div>

              <div className="flex flex-col md:col-span-2">
                <span className="text-gray-500">Найденная рассрочка:</span>
                <span className="font-semibold text-[#223042] text-base">
                  № {data.client.searched_installment_number}
                </span>
              </div>

              <div className="flex flex-col md:col-span-2">
                <span className="text-gray-500">Всего рассрочек:</span>
                <span className="font-semibold text-[#223042] text-base">
                  {data.summary.total_installments}
                </span>
              </div>

              <div className="flex flex-col md:col-span-2">
                <span className="text-gray-500">Оплачено:</span>
                <span className="font-semibold text-[#223042] text-base">
                  {formatCurrency(data.summary.total_paid)}
                </span>
              </div>

              <div className="flex flex-col md:col-span-2">
                <span className="text-gray-500">Остаток:</span>
                <span className="font-semibold text-[#223042] text-base">
                  {formatCurrency(data.summary.total_remaining)}
                </span>
              </div>

              <div className="flex flex-col md:col-span-2">
                <span className="text-gray-500">Просрочено:</span>
                <span className="font-semibold text-[#223042] text-base">
                  {formatCurrency(data.summary.total_overdue)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* INSTALLMENT CARDS */}
        {data &&
          data.installments &&
          Array.isArray(data.installments) &&
          data.installments.map((inst, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl shadow-sm border border-gray-200 mb-4"
            >
              {/* DESKTOP HEADER */}
              <div className="hidden md:block">
                <div
                  onClick={() => {
                    const newSet = new Set(openIndexes);
                    newSet.has(i) ? newSet.delete(i) : newSet.add(i);
                    setOpenIndexes(newSet);
                  }}
                  className="flex items-center justify-between p-6 cursor-pointer hover:bg-gray-50 transition-colors rounded-2xl"
                >
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-[#223042] mb-1">
                      {inst.product_name}
                    </h4>
                  </div>

                  <div className="flex items-center justify-between w-full max-w-2xl text-sm">
                    <div className="text-left">
                      <div className="font-semibold text-[#223042]">
                        № {inst.installment_number}
                      </div>
                      <div className="text-gray-500">Договор</div>
                    </div>

                    <div className="text-left">
                      <div className="font-semibold text-[#223042]">
                        {inst.term_months} мес.
                      </div>
                      <div className="text-gray-500">Срок</div>
                    </div>

                    <div className="text-right">
                      <div className="font-semibold text-[#223042]">
                        {formatCurrency(inst.installment_price)}
                      </div>
                      <div className="text-gray-500">Стоимость</div>
                    </div>

                    <div className="text-right">
                      <div className="font-semibold text-[#223042]">
                        {formatCurrency(inst.remaining_amount)}
                      </div>
                      <div className="text-gray-500">Остаток</div>
                    </div>

                    <span
                      className={`px-3 py-1.5 rounded-full text-xs font-normal w-28 text-center ${getStatusStyle(
                        getInstallmentStatus(inst)
                      )}`}
                    >
                      {capitalizeFirst(getInstallmentStatus(inst))}
                    </span>

                    <div className="text-[#2d9f8a]">
                      <svg
                        className={`w-5 h-5 transition-transform ${
                          openIndexes.has(i) ? "rotate-180" : ""
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              {/* MOBILE HEADER */}
              <div className="md:hidden">
                <div
                  onClick={() => {
                    const newSet = new Set(openIndexes);
                    newSet.has(i) ? newSet.delete(i) : newSet.add(i);
                    setOpenIndexes(newSet);
                  }}
                  className="p-4 cursor-pointer hover:bg-gray-50 transition-colors rounded-2xl"
                >
                  <div className="flex items-start justify-between mb-3">
                    <h4 className="text-lg font-semibold text-[#223042] flex-1 pr-4">
                      {inst.product_name}
                    </h4>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-normal ${getStatusStyle(
                          getInstallmentStatus(inst)
                        )}`}
                      >
                        {capitalizeFirst(getInstallmentStatus(inst))}
                      </span>

                      <svg
                        className={`w-5 h-5 text-[#2d9f8a] transition-transform ${
                          openIndexes.has(i) ? "rotate-180" : ""
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-gray-500">Договор:</span>
                      <span className="font-semibold text-[#223042] ml-1">
                        № {inst.installment_number}
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-500">Срок:</span>
                      <span className="font-semibold text-[#223042] ml-1">
                        {inst.term_months} мес.
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-500">Стоимость:</span>
                      <span className="font-semibold text-[#223042] ml-1">
                        {formatCurrency(inst.installment_price)}
                      </span>
                    </div>

                    <div>
                      <span className="text-gray-500">Остаток:</span>
                      <span className="font-semibold text-[#223042] ml-1">
                        {formatCurrency(inst.remaining_amount)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

        {/* ===== PART 3 — вставляй следующую часть */}


              {/* PAYMENTS LIST */}
              {openIndexes.has(i) && inst.payments && (
                <div className="border-t border-gray-200">
                  
                  {/* DESKTOP PAYMENTS */}
                  <div className="hidden md:block p-6">
                    <h5 className="font-semibold text-[#223042] mb-4">
                      График платежей
                    </h5>

                    <div className="space-y-3">
                      {inst.payments.map((payment, j) => {
                        const today = new Date().toISOString().split("T")[0];

                        let status = payment.is_paid
                          ? "Оплачено"
                          : new Date(payment.due_date) < new Date(today)
                          ? "Просрочено"
                          : new Date(payment.due_date).toDateString() ===
                            new Date(today).toDateString()
                          ? "К оплате"
                          : "Предстоящий";

                        const displayAmount =
                          payment.is_paid && payment.paid_amount
                            ? payment.paid_amount
                            : payment.expected_amount;

                        return (
                          <div
                            key={j}
                            className="bg-gray-50 rounded-xl p-4"
                          >
                            <div className="flex items-center justify-between text-sm w-full">

                              <div className="text-left">
                                <div className="font-semibold text-[#223042]">
                                  {getPaymentName(payment, j)}
                                </div>
                              </div>

                              <div className="text-left">
                                <div className="font-semibold text-[#223042]">
                                  {formatDate(payment.due_date)}
                                </div>
                                <div className="text-gray-500">
                                  Срок оплаты
                                </div>
                              </div>

                              <div className="text-left">
                                <div className="font-semibold text-[#223042]">
                                  {formatCurrency(displayAmount)}
                                </div>
                                <div className="text-gray-500">
                                  {payment.is_paid ? "Оплачено" : "Сумма"}
                                </div>
                              </div>

                              <span
                                className={`px-3 py-1.5 rounded-full text-xs font-normal w-28 text-center ${getStatusStyle(
                                  status
                                )}`}
                              >
                                {status}
                              </span>

                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* MOBILE PAYMENTS */}
                  <div className="md:hidden p-4">
                    <h5 className="font-semibold text-[#223042] mb-4">
                      График платежей
                    </h5>

                    <div className="space-y-3">
                      {inst.payments.map((payment, j) => {
                        const today = new Date().toISOString().split("T")[0];

                        let status = payment.is_paid
                          ? "Оплачено"
                          : new Date(payment.due_date) < new Date(today)
                          ? "Просрочено"
                          : new Date(payment.due_date).toDateString() ===
                            new Date(today).toDateString()
                          ? "К оплате"
                          : "Предстоящий";

                        const displayAmount =
                          payment.is_paid && payment.paid_amount
                            ? payment.paid_amount
                            : payment.expected_amount;

                        return (
                          <div
                            key={j}
                            className="bg-gray-50 rounded-xl p-4"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <div className="font-semibold text-[#223042]">
                                {getPaymentName(payment, j)}
                              </div>

                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-normal ${getStatusStyle(
                                  status
                                )}`}
                              >
                                {status}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-sm">
                              <div>
                                <span className="text-gray-500">
                                  Срок оплаты:
                                </span>
                                <div className="font-semibold text-[#223042]">
                                  {formatDate(payment.due_date)}
                                </div>
                              </div>

                              <div>
                                <span className="text-gray-500">
                                  {payment.is_paid
                                    ? "Оплачено:"
                                    : "Сумма:"}
                                </span>
                                <div className="font-semibold text-[#223042]">
                                  {formatCurrency(displayAmount)}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>
              )}
            </div>
          ))}

      </div>

      <ContactSection />
    </div>
  );
}
