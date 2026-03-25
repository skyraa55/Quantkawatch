import { loadEnv } from "./config/env";
import { buildApp } from "./core/build-app";

async function main() {
  try {
    const env = loadEnv();
    const app = await buildApp({ env });

    await app.listen({ port: env.MIDDLEWARE_PORT, host: "0.0.0.0" });
  } catch (error) {
    console.error(error instanceof Error ? error.message : "[ERROR] Middleware failed to start");
    process.exit(1);
  }
}

main();
