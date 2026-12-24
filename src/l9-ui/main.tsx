// L9: screens change the most, so nothing below may depend on anything here.
import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
