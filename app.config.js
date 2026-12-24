/**
 * Adds the Firebase config for Android push notifications to app.json's settings, only when it is available:
 * - on EAS Build, from the secret file variable GOOGLE_SERVICES_JSON (see README, "Phone notifications");
 * - on your computer, from ./google-services.json (git-ignored).
 * Without it the app still builds and works; alerts then stay inside the app.
 */
const fs = require('fs');

module.exports = ({ config }) => {
  const file =
    process.env.GOOGLE_SERVICES_JSON || (fs.existsSync('./google-services.json') ? './google-services.json' : undefined);
  return { ...config, android: { ...config.android, ...(file ? { googleServicesFile: file } : {}) } };
};
