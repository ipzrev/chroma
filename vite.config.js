import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/chroma/",
  devtools: {
    apply: "serve",
  },
  plugins: [react()],
});
