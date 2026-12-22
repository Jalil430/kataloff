import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

const root = document.getElementById("root");
const pathname = location.pathname.replace(/\/index\.html$/, "/");
const path = pathname.endsWith("/") ? pathname : pathname + "/";

if (import.meta.env.MODE !== "public-pages" && path === "/check/") {
  import("./Account.jsx").then((module) => {
    const Account = module.default;
    createRoot(root).render(<StrictMode><Account /></StrictMode>);
  });
} else {
  const page = <StrictMode><App path={path} /></StrictMode>;
  if (root.hasChildNodes()) hydrateRoot(root, page);
  else createRoot(root).render(page);
}
