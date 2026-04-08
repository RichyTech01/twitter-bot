const fs = require("fs");
const path = require("path");

function uniqueList(items) {
  return [...new Set(items.filter(Boolean))];
}

function createDefaultState() {
  return {
    repliedTweetUrls: [],
    previewedTweetUrls: [],
    replyHistory: [],
    runs: [],
    lastRunAt: null,
  };
}

function loadState(config) {
  const { filePath } = config.state;

  if (!fs.existsSync(filePath)) {
    return createDefaultState();
  }

  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return {
      ...createDefaultState(),
      ...raw,
      repliedTweetUrls: uniqueList(raw.repliedTweetUrls || []),
      previewedTweetUrls: uniqueList(raw.previewedTweetUrls || []),
      replyHistory: Array.isArray(raw.replyHistory) ? raw.replyHistory : [],
      runs: Array.isArray(raw.runs) ? raw.runs : [],
    };
  } catch (error) {
    return createDefaultState();
  }
}

function saveState(config, state) {
  const { filePath } = config.state;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const payload = {
    ...state,
    repliedTweetUrls: uniqueList(state.repliedTweetUrls).slice(-500),
    previewedTweetUrls: uniqueList(state.previewedTweetUrls).slice(-500),
    replyHistory: (state.replyHistory || []).slice(-200),
    runs: (state.runs || []).slice(-50),
    lastRunAt: new Date().toISOString(),
  };

  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
}

function rememberReply(state, tweetUrl, record) {
  state.repliedTweetUrls.push(tweetUrl);
  state.replyHistory.unshift({
    ...record,
    action: "posted",
    timestamp: new Date().toISOString(),
  });
}

function rememberPreview(state, tweetUrl, record) {
  state.previewedTweetUrls.push(tweetUrl);
  state.replyHistory.unshift({
    ...record,
    action: "previewed",
    timestamp: new Date().toISOString(),
  });
}

function appendRun(state, summary) {
  state.runs.unshift({
    ...summary,
    timestamp: new Date().toISOString(),
  });
}

module.exports = {
  appendRun,
  loadState,
  rememberPreview,
  rememberReply,
  saveState,
};
