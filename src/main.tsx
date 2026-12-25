import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource-variable/outfit";
import "@fontsource-variable/noto-sans-sc";
import "./index.css";
import App from "./App";
import { initToySafeArea } from "./lib/toySafeArea";

registerSW({ immediate: true });
const stopSafeArea = initToySafeArea();
window.addEventListener("pagehide", stopSafeArea, { once: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
