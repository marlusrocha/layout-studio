// Registro do app instalável (PWA). O service worker usa rede primeiro e cache
// versionado como reserva offline; quando uma versão nova assume o controle,
// a página recarrega uma única vez para não ficar com módulos antigos em memória.
export function registerPwa() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  const register = () => {
    navigator.serviceWorker
      .register("./sw.js", { scope: "./", updateViaCache: "none" })
      .then(reg => reg.update().catch(() => {}))
      .catch(() => {});
  };

  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
