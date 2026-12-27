import Header from "./components/Header.jsx";
import HomePage from "./components/HomePage.jsx";
import Calculator from "./components/Calculator.jsx";

export default function App({ path }) {
  return (
    <>
      <Header path={path} />
      {path === "/calculator/" ? <Calculator /> : <HomePage />}
    </>
  );
}
