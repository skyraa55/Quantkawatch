import { loadEnv } from "./config/env";
import { buildApp } from "./core/build-app";

async function main() {
  try {
    const env = loadEnv();
    const app = await buildApp({ env });
    let shuttingDown = false;

    const shutdown = async (signal: string) => {
      if (shuttingDown) {
        return;
      }
      shuttingDown = true;
      app.log.info({ signal }, "shutdown signal received");
      try {
        await app.close();
        process.exit(0);
      } catch (error) {
        app.log.error(error, "graceful shutdown failed");
        process.exit(1);
      }
    };

    process.on("SIGTERM", () => {
      void shutdown("SIGTERM");
    });
    process.on("SIGINT", () => {
      void shutdown("SIGINT");
    });

    await app.listen({ port: env.MIDDLEWARE_PORT, host: "0.0.0.0" });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "[ERROR] Middleware failed to start");
    process.exit(1);
  }
}

main();
