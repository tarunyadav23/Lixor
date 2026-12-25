import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "REACT_APP_");
  return {
    plugins: [react()],
    define: {
      "process.env.REACT_APP_BACKEND_URL": JSON.stringify(env.REACT_APP_BACKEND_URL || ""),
    },
    server: { port: 3000, strictPort: true },
    preview: { port: 3000, strictPort: true },
    build: { outDir: "build", emptyOutDir: true },
  };
});
