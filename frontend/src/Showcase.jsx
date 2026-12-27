import { useLayoutEffect } from "react";
import { HashRouter, Routes, Route, useLocation } from "react-router-dom";
import Header from "./components/Header.jsx";
import HomePage from "./components/HomePage.jsx";
import Calculator from "./components/Calculator.jsx";
import ClientSearch from "./components/ClientSearch.jsx";

// HashRouter uses the browser fragment for routes, so it can't scroll to sections itself.
function Pages() {
  const { hash, key, pathname, state } = useLocation();

  useLayoutEffect(() => {
    const section = hash && document.getElementById(hash.slice(1));
    if (section) {
      section.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    } else {
      window.scrollTo(0, 0);
    }
  }, [hash, key, pathname]);

  return (
    <>
      <Header path={pathname === "/" ? "/" : pathname + "/"} />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/calculator" element={<Calculator initial={state} />} />
        <Route path="/check" element={<ClientSearch />} />
      </Routes>
    </>
  );
}

export default function Showcase() {
  return <HashRouter><Pages /></HashRouter>;
}
