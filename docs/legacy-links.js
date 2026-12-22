// Old WhatsApp links carry lookup data in the fragment. Never turn it into a query.
(() => {
  function redirect() {
    const { hash, pathname, search } = location;
    const route = hash.split(/[?#]/, 2)[1]?.replace(/\/$/, "");
    const account = /^\/check\/?$/.test(pathname);
    if (route === "/check" && !account) {
      location.replace("/check/" + hash);
    } else if (route === "/calculator") {
      location.replace("/calculator/" + search);
    } else if (route === "") {
      location.replace("/" + search);
    }
  }
  redirect();
  addEventListener("hashchange", redirect);
})();
