const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });

const MODE_GUIDES = {
  funny:
    "Sound witty and playful, but still grounded in the source tweet. Use light humor, not forced jokes.",
  relatable:
    "Sound like a real peer who has been in similar situations. Keep it warm, natural, and specific.",
  insightful:
    "Add one sharp, useful thought that deepens the original point without sounding preachy.",
};

const DEFAULT_BLOCKED_KEYWORDS = [
  "rip",
  "rest in peace",
  "passed away",
  "death",
  "tragedy",
  "condolences",
  "war",
  "election",
  "politics",
  "nsfw",
  "giveaway",
  "follow for follow",
];

function parseCsv(value) {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeMode(value) {
  const mode = (value || "relatable").toLowerCase();
  return MODE_GUIDES[mode] ? mode : "relatable";
}

function normalizePostMode(value) {
  const mode = (value || "preview").toLowerCase();
  return mode === "auto" ? "auto" : "preview";
}

function normalizeSearchTab(value) {
  const tab = (value || "live").toLowerCase();
  return tab === "top" ? "top" : "live";
}

function loadConfig() {
  const topicQueries = parseCsv(
    process.env.TOPIC_QUERIES || process.env.X_TOPIC_QUERIES
  );

  if (topicQueries.length === 0) {
    throw new Error(
      "Missing TOPIC_QUERIES. Add a comma-separated list in .env, for example: TOPIC_QUERIES=ai agents,creator monetization,build in public"
    );
  }

  const responseMode = normalizeMode(process.env.RESPONSE_MODE);
  const postMode = normalizePostMode(process.env.POST_MODE);

  return {
    twitter: {
      cdpEndpoint: process.env.X_CDP_ENDPOINT || "http://localhost:9222",
      searchTab: normalizeSearchTab(process.env.SEARCH_TAB),
      topicQueries,
      searchResultLimit: parseInteger(process.env.SEARCH_RESULT_LIMIT, 18),
      scrollPasses: parseInteger(process.env.SEARCH_SCROLL_PASSES, 4),
    },
    execution: {
      repliesPerRun: parseInteger(process.env.REPLIES_PER_RUN, 3),
      postMode,
    },
    profile: {
      handle: process.env.ACCOUNT_HANDLE || "",
      niche:
        process.env.ACCOUNT_NICHE ||
        "a focused Twitter/X account in a clear niche",
      audience:
        process.env.TARGET_AUDIENCE ||
        "people who actively care about the configured topic queries",
      voice:
        process.env.ACCOUNT_VOICE ||
        "practical, concise, human, confident, and never spammy",
      monetizationModel:
        process.env.MONETIZATION_MODEL || "impression-based monetization",
    },
    ai: {
      provider: process.env.OPENAI_API_KEY ? "openai" : "heuristic",
      openAiApiKey: process.env.OPENAI_API_KEY || "",
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      responseMode,
      modeGuide: MODE_GUIDES[responseMode],
    },
    safety: {
      blockedKeywords: [
        ...new Set([
          ...DEFAULT_BLOCKED_KEYWORDS,
          ...parseCsv(process.env.BLOCKED_KEYWORDS).map((item) =>
            item.toLowerCase()
          ),
        ]),
      ],
      blockedAuthors: parseCsv(process.env.BLOCKED_AUTHORS).map((item) =>
        item.toLowerCase()
      ),
      minTweetWords: parseInteger(process.env.MIN_TWEET_WORDS, 6),
      maxReplyCharacters: parseInteger(process.env.MAX_REPLY_CHARACTERS, 220),
    },
    state: {
      filePath: path.resolve(
        process.cwd(),
        process.env.STATE_FILE || "data/ai-growth-state.json"
      ),
    },
  };
}

module.exports = {
  MODE_GUIDES,
  loadConfig,
};
