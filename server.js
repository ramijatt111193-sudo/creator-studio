// Creator Studio — standalone server (long-running: local / VPS).
// The app itself lives in lib/app.js so the Vercel serverless entry
// (api/index.js) can share it. Run: npm install && npm start
const { createApp, printStartup } = require('./lib/app');

const PORT = Number(process.env.PORT || 3000);
const app = createApp();

app.listen(PORT, async () => {
  console.log(`\nCreator Studio running at http://localhost:${PORT}`);
  await printStartup();
  console.log('  Owner code: set via OWNER_CODE env, the first-run screen, or Admin → change owner code.\n');
});
