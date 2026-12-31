import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";
import App from "./App";
import { ToastProvider } from "./components/ToastProvider";
import { PrivacyProvider } from "./components/PrivacyProvider";

const rootElement = document.getElementById("root")!;
const root = ReactDOM.createRoot(rootElement);

root.render(
  <React.StrictMode>
    <ToastProvider>
      <PrivacyProvider>
        <App />
      </PrivacyProvider>
    </ToastProvider>
  </React.StrictMode>
);

// Service Worker ausschließlich in Production registrieren (localhost bleibt cache-frei)
if (
  process.env.NODE_ENV === "production" &&
  typeof window !== "undefined" &&
  "serviceWorker" in navigator
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Leiser Fallback, falls Browser SW blockiert
    });
  });
}
