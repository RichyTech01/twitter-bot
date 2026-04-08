const { chromium } = require("playwright");

async function openTwitterSession(config) {
  const browser = await chromium.connectOverCDP(config.twitter.cdpEndpoint);
  const contexts = browser.contexts();

  if (contexts.length === 0) {
    throw new Error(
      `No browser context found at ${config.twitter.cdpEndpoint}. Start Chrome with remote debugging enabled and log into X first.`
    );
  }

  const page = await contexts[0].newPage();
  return { browser, page };
}

async function closeTwitterSession(session) {
  if (!session) {
    return;
  }

  try {
    if (session.page && !session.page.isClosed()) {
      await session.page.close();
    }
  } catch (error) {
    // Ignore teardown noise from shared browser sessions.
  }
}

module.exports = {
  closeTwitterSession,
  openTwitterSession,
};
