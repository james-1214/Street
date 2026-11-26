import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

let server;
async function start() {
  await connectDatabase();
  server = app.listen(env.PORT, () => console.log(`StreetRage API listening on ${env.PORT}`));
}
async function shutdown(signal) {
  console.log(`${signal}: shutting down`);
  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
start().catch(error => {
  console.error('Server startup failed:', error.message);
  process.exit(1);
});
