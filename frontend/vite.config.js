import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => ({
  base: mode === "showcase" ? "./" : "/",
  build: mode === "showcase"
    ? { outDir: "dist/preview", rollupOptions: { output: { inlineDynamicImports: true } } }
    : { assetsDir: mode === "public-pages" ? "public-static" : "static" },
  plugins: [tailwindcss(), react()],
}));
