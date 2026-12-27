import { useState } from "react";
import { TbBrandWhatsapp, TbX } from "react-icons/tb";
import { WHATSAPP_NUMBER } from "../lib/api.js";
import { fmtRub } from "../lib/format.js";

export default function ModalForm({ dialog, plan, quote }) {
  const [clientName, setClientName] = useState("");
  const [productName, setProductName] = useState("");
  const { price, term, hasGuarantor, hasDown } = plan;
  const { monthlyPayment, downPayment, total } = quote;

  function submit(event) {
    event.preventDefault();
    if (!clientName.trim() || !productName.trim()) return;
    const message = [
      "*Новая заявка на рассрочку*",
      `*Имя клиента:* ${clientName.trim()}`,
      `*Товар:* ${productName.trim()}`,
      `*Стоимость товара:* ${fmtRub(price)}`,
      `*Первоначальный взнос:* ${hasDown ? fmtRub(downPayment) : "Нет"}`,
      `*Срок:* ${term} мес.`,
      `*Поручитель:* ${hasGuarantor ? "Есть" : "Нет"}`,
      "",
      `*Ежемесячный платёж:* ${fmtRub(monthlyPayment)}`,
      `*Общая сумма рассрочки:* ${fmtRub(total)}`,
    ].join("\n");
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    dialog.current.close();
  }

  return (
    <dialog
      className="application-dialog finance-panel" ref={dialog} aria-labelledby="application-title"
      onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}
    >
      <form className="finance-form" onSubmit={submit}>
        <button type="button" className="dialog-close" aria-label="Закрыть" onClick={() => dialog.current.close()}>
          <TbX size={22} aria-hidden="true" />
        </button>
        <h2 id="application-title">Заявка на рассрочку</h2>
        <p>{fmtRub(monthlyPayment)} в месяц · {term} мес.</p>
        <label>
          Ваше имя
          <input required autoComplete="name" placeholder="Как к вам обращаться?"
            value={clientName} onChange={event => setClientName(event.target.value)} />
        </label>
        <label>
          Название товара
          <input required placeholder="Например, смартфон"
            value={productName} onChange={event => setProductName(event.target.value)} />
        </label>
        <button className="site-action site-primary-action" type="submit"
          disabled={!clientName.trim() || !productName.trim()}>
          <TbBrandWhatsapp size={22} aria-hidden="true" /> Перейти в WhatsApp
        </button>
        <small>Откроется чат с менеджером. Проверьте расчёт и отправьте сообщение.</small>
      </form>
    </dialog>
  );
}
