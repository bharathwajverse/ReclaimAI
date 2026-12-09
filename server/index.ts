import { createApp } from './app.js';
import { loadConfig } from './config/env.js';

const config = loadConfig();
const app = createApp();

app.listen(config.port, '0.0.0.0', () => {
  console.log(
    `ReclaimAI server listening on http://0.0.0.0:${config.port} (env=${config.nodeEnv}, firestore=${config.useFirestore}, gcs=${config.useGcs})`
  );
});
