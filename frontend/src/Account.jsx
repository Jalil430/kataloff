import { HashRouter } from "react-router-dom";
import Header from "./components/Header.jsx";
import ClientSearch from "./components/ClientSearch.jsx";

export default function Account() {
  return (
    <HashRouter>
      <Header path="/check/" />
      <main><ClientSearch /></main>
    </HashRouter>
  );
}
