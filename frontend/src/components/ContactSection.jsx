import { TbBrandWhatsapp, TbMail, TbPhone } from "react-icons/tb";
import { WHATSAPP_NUMBER } from "../lib/api.js";

const message = encodeURIComponent("Здравствуйте! Хочу узнать больше об исламской рассрочке.");

export default function ContactSection() {
  return (
    <footer className="site-contact" id="contacts">
      <div className="site-width site-contact-inner">
        <div>
          <h2>Остались вопросы?</h2>
          <p>Напишите в WhatsApp, какой товар вы выбрали и сколько он стоит. Поможем рассчитать платёж.</p>
          <address>
            <a href="tel:+79380000599">
              <TbPhone aria-hidden="true" /> +7 (938) 000-05-99
            </a>
            <a href="mailto:kataloff.if@yandex.com">
              <TbMail aria-hidden="true" /> kataloff.if@yandex.com
            </a>
          </address>
        </div>
        <a
          className="site-action site-light-action"
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <TbBrandWhatsapp size={24} aria-hidden="true" /> Написать в WhatsApp
        </a>
      </div>
    </footer>
  );
}
