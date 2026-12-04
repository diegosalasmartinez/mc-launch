import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";

// Self-hosted fonts, bundled so the app looks the same offline and on every OS.
// Pixelify Sans: display type. Cascadia Mono: reading text and every digit.
import "@fontsource/pixelify-sans/latin-400.css";
import "@fontsource/pixelify-sans/latin-ext-400.css";
import "@fontsource/cascadia-mono/latin-400.css";
import "@fontsource/cascadia-mono/latin-600.css";
import "@fontsource/cascadia-mono/latin-ext-400.css";
import "@fontsource/cascadia-mono/latin-ext-600.css";
import "@fontsource/cascadia-mono/symbols2-400.css";

import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/app.css";

const container = document.getElementById("root");
if (!container) throw new Error("#root not found");

createRoot(container).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
