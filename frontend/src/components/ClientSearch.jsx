import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { TbArrowLeft, TbArrowRight, TbChevronDown, TbLogout, TbSearch } from "react-icons/tb";
import { ClientSummary } from "./ClientSummary.jsx";
import { exampleAccount } from "../lib/exampleAccount.js";
import { normalizeName, readPersonalLink } from "../lib/personalLink.js";
import { forgetLookup, rememberLookup, restoreLookup } from "../lib/rememberLookup.js";
import ContactSection from "./ContactSection.jsx";

const showcase = import.meta.env.MODE === "showcase";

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
        Number(merged.summary[field] ?? 0) + Number(item.summary?.[field] ?? 0);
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
  if (showcase) throw new Error("В этой версии поиск по базе отключён. Откройте пример с вымышленными данными.");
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
  const [personal, setPersonal] = useState(null);
  const [initializing, setInitializing] = useState(!showcase);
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
    try {
      const results = await findInstallments(fields, request.signal);
      if (request.signal.aborted) return;
      setData(results);
      window.scrollTo(0, 0);
      if (fromLink) {
        const saved = await rememberLookup(fields, request.signal).catch(() => false);
        if (!request.signal.aborted) {
          setPersonal({ ...fields, saved, temporary: !saved });
          if (saved) channel.current?.postMessage("reset");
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
    if (showcase) return;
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

  function searchInstallments(event) {
    event.preventDefault();
    if (canSearch) search({ name: normalizeName(fio), number: installmentNumber });
  }

  function showExample() {
    setError("");
    setFio("");
    setInstallmentNumber("");
    setData(exampleAccount());
    window.scrollTo(0, 0);
  }

  return (
    <>
      <main className={data ? "finance account-results" : "finance finance-wash lookup"}>
        <div className="site-width finance-inner">
          <div className="finance-title">
            <div>
              <h1>Мои <span>рассрочки</span></h1>
              {data && (
                <p className="account-name">
                  {data.client.name}
                  {showcase && <span>Пример с вымышленными данными</span>}
                </p>
              )}
            </div>
            {personal ? (
              <button type="button" className="finance-link" onClick={logout}>
                <TbLogout aria-hidden="true" size={20} /> Выйти
              </button>
            ) : data && (
              <button type="button" className="finance-link" onClick={reset}>
                <TbArrowLeft aria-hidden="true" size={20} /> К поиску
              </button>
            )}
          </div>

          {initializing ? (
            <p className="lookup-status" role="status">Проверяем данные…</p>
          ) : data ? (
            <ClientSummary data={data} />
          ) : (
            <div className="lookup-layout">
              <p className="lookup-lead">Узнайте остаток, дату ближайшего платежа и&nbsp;посмотрите историю выплат.</p>
              {personal ? (
                <section className="finance-panel lookup-personal">
                  {loading && <p role="status">Ищем ваши рассрочки…</p>}
                  {error && (
                    <>
                      <p role="alert" className="lookup-error">{error}</p>
                      <button type="button" className="site-action site-primary-action"
                        onClick={() => search(personal, !personal.saved)}>Повторить поиск</button>
                      <button type="button" className="finance-link" onClick={logout}>Ввести вручную</button>
                    </>
                  )}
                </section>
              ) : (
                <form className="finance-form finance-panel lookup-form" aria-label="Поиск рассрочек"
                  aria-busy={loading} onSubmit={searchInstallments}>
                  <label>
                    ФИО
                    <input
                      type="text" autoComplete="name" disabled={loading} required
                      aria-label="Фамилия Имя Отчество" placeholder="Фамилия Имя Отчество"
                      value={fio} onChange={event => { setFio(event.target.value); setError(""); }}
                    />
                  </label>
                  <label>
                    Номер рассрочки
                    <input
                      type="text" inputMode="numeric" autoComplete="off" disabled={loading} required
                      aria-label="Номер рассрочки" placeholder="Номер из договора"
                      value={installmentNumber}
                      onChange={event => {
                        const value = event.target.value.replace(/\s/g, "");
                        if (/^\d*$/.test(value)) {
                          setInstallmentNumber(value);
                          setError("");
                        }
                      }}
                    />
                  </label>
                  {error && <p role="alert" className="lookup-error">{error}</p>}
                  <button className="site-action site-primary-action" type="submit" disabled={!canSearch}>
                    <TbSearch size={21} aria-hidden="true" />
                    {loading ? "Ищем рассрочки…" : "Найти"}
                  </button>
                  {showcase && (
                    <button type="button" className="finance-link lookup-example" onClick={showExample}>
                      Посмотреть пример <TbArrowRight aria-hidden="true" size={19} />
                    </button>
                  )}
                </form>
              )}
              {!personal && (
                <details className="lookup-help">
                  <summary>Где найти номер рассрочки? <TbChevronDown size={18} aria-hidden="true" /></summary>
                  <p>Посмотрите номер в договоре. Введите все цифры, включая нули в начале. Если у вас есть персональная ссылка от Kataloff, откройте её для автоматического поиска.</p>
                </details>
              )}
            </div>
          )}

          {data && personal && (
            <p className="lookup-status" role="status">
              {personal.saved
                ? "Вход сохранён на этом устройстве"
                : personal.temporary
                ? "Сохранить вход не удалось. В следующий раз откройте ссылку снова."
                : "Поиск по персональной ссылке"}
            </p>
          )}
        </div>
      </main>
      <ContactSection />
    </>
  );
}
