import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const frontendPort = Number(env.FRONTEND_PORT);

  if (!frontendPort) {
    throw new Error("FRONTEND_PORT must be defined in frontend/.env");
  }

  return {
    plugins: [react()],
    server: {
      host: "0.0.0.0",
      port: frontendPort
    }
  };
});
