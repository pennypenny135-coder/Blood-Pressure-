import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./styles/print.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// 要求瀏覽器「持久儲存」，減少 IndexedDB 被系統自動清除嘅機會
if (navigator.storage && typeof navigator.storage.persist === "function") {
  void navigator.storage.persist().catch(() => undefined);
}

// 手寫 Service Worker（public/sw.js）：離線可開、可安裝
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => undefined);
  });
}
