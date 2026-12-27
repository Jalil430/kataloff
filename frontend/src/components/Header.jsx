import { useEffect, useRef, useState } from "react";
import Link from "./SiteLink.jsx";
import { TbMenu, TbUser } from "react-icons/tb";

const logo = import.meta.env.BASE_URL + "kataloff-logo.svg";
const mark = import.meta.env.BASE_URL + "kataloff-mark.svg";

export default function Header({ path }) {
  const [open, setOpen] = useState(false);
  const header = useRef(null);
  const toggle = useRef(null);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!header.current.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function closeMenu() {
    setOpen(false);
  }

  return (
    <header className="site-header" ref={header}>
      <div className="site-width site-bar">
        <Link to="/" className="site-brand" aria-label="Kataloff, главная" onClick={closeMenu}>
          <picture>
            <source media="(max-width: 30rem)" srcSet={mark} />
            <img src={logo} alt="Kataloff Islamic Finance" width="1648" height="470" />
          </picture>
        </Link>
        <button
          ref={toggle}
          type="button"
          className="site-menu-toggle"
          aria-label={open ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen(!open)}
        >
          <TbMenu aria-hidden="true" />
        </button>
        <nav className="site-nav" id="site-menu" aria-label="Основное меню" data-open={open} onClick={closeMenu}>
          <Link className="site-home-link" to="/">Главная</Link>
          <Link to="/#terms">Условия</Link>
          <Link to="/calculator" aria-current={path === "/calculator/" ? "page" : undefined}>Калькулятор</Link>
          <Link to="/#questions">Вопросы</Link>
          <Link to="#contacts">Контакты</Link>
        </nav>
        <Link className="site-account site-action" to="/check" onClick={closeMenu}
          aria-current={path === "/check/" ? "page" : undefined}>
          <TbUser aria-hidden="true" size={20} /> Мои рассрочки
        </Link>
      </div>
    </header>
  );
}
