const axios = require("axios");

const GENERIC_OPENERS = [
  "great post",
  "love this",
  "so true",
  "this is great",
  "nice one",
  "facts",
  "100%",
];

function buildInstructions(config) {
  return [
    "You write Twitter/X replies for impression-driven growth.",
    "The reply must feel human, timely, and specific to the source tweet.",
    `Reply mode: ${config.ai.responseMode}. ${config.ai.modeGuide}`,
    `Account niche: ${config.profile.niche}.`,
    `Target audience: ${config.profile.audience}.`,
    `Voice: ${config.profile.voice}.`,
    `Monetization model: ${config.profile.monetizationModel}.`,
    "Rules:",
    "- Return exactly one reply and nothing else.",
    `- Maximum ${config.safety.maxReplyCharacters} characters.`,
    "- Reference a concrete detail or implication from the tweet.",
    "- No hashtags.",
    "- No links.",
    "- No hard sell, no DM pitch, no generic praise.",
    "- No mention of being an AI or automation.",
    "- Avoid sounding like a bot or engagement farmer.",
  ].join("\n");
}

function buildInput(tweet, config) {
  return [
    `Topic query that surfaced this tweet: ${tweet.query}`,
    `Tweet author: @${tweet.username}`,
    `Tweet text: ${tweet.text}`,
    config.profile.handle
      ? `The reply is being posted from @${config.profile.handle}.`
      : "No account handle is configured.",
    "Write the best reply for qualified impressions.",
  ].join("\n");
}

function extractOutputText(responseData) {
  if (
    typeof responseData.output_text === "string" &&
    responseData.output_text.trim()
  ) {
    return responseData.output_text.trim();
  }

  const parts = [];

  for (const item of responseData.output || []) {
    for (const content of item.content || []) {
      if (typeof content.text === "string" && content.text.trim()) {
        parts.push(content.text.trim());
      }
    }
  }

  return parts.join("\n").trim();
}

function sanitizeReply(reply, maxCharacters) {
  return reply
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxCharacters)
    .trim();
}

function assertReplyQuality(reply) {
  const lowerReply = reply.toLowerCase();

  if (!reply || reply.length < 12) {
    throw new Error("Generated reply is too short");
  }

  if (GENERIC_OPENERS.some((opener) => lowerReply.startsWith(opener))) {
    throw new Error("Generated reply is too generic");
  }
}

function buildHeuristicReply(tweet, config) {
  const firstSentence = tweet.text.split(/(?<=[.!?])\s+/)[0].trim();
  const trimmedSentence = firstSentence.slice(0, 120).replace(/\s+/g, " ");
  const trimmedFragment = trimmedSentence.replace(/[.!?]+$/, "");

  if (config.ai.responseMode === "funny") {
    return sanitizeReply(
      `The part people skip is that "${trimmedFragment}" usually looks obvious only after you've learned it the hard way.`,
      config.safety.maxReplyCharacters
    );
  }

  if (config.ai.responseMode === "insightful") {
    return sanitizeReply(
      `This usually lands because it touches the part most people underestimate: execution after the initial idea feels obvious.`,
      config.safety.maxReplyCharacters
    );
  }

  return sanitizeReply(
    `Been there. ${trimmedFragment} is exactly where the gap between theory and real execution shows up.`,
    config.safety.maxReplyCharacters
  );
}

async function generateOpenAiReply(tweet, config) {
  const response = await axios.post(
    "https://api.openai.com/v1/responses",
    {
      model: config.ai.model,
      instructions: buildInstructions(config),
      input: buildInput(tweet, config),
    },
    {
      headers: {
        Authorization: `Bearer ${config.ai.openAiApiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 60000,
    }
  );

  const reply = sanitizeReply(
    extractOutputText(response.data),
    config.safety.maxReplyCharacters
  );

  assertReplyQuality(reply);
  return reply;
}

async function generateReply(tweet, config) {
  if (config.ai.provider !== "openai") {
    return buildHeuristicReply(tweet, config);
  }

  return generateOpenAiReply(tweet, config);
}

module.exports = {
  generateReply,
};
