import { Link } from "react-router-dom";

// Only the portable HTML preview uses fragment-based routes.
export default function SiteLink({ to, state, ...props }) {
  if (import.meta.env.MODE === "showcase") {
    return <Link to={to} state={state} {...props} />;
  }
  const path = to === "/calculator" || to === "/check" ? to + "/" : to;
  const quote = state ? "#" + new URLSearchParams(state) : "";
  return <a href={path + quote} {...props} />;
}
