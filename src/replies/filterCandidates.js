const ENGAGEMENT_BAIT_PATTERNS = [
  /follow\s+for\s+follow/i,
  /retweet\s+to\s+win/i,
  /dm\s+me/i,
  /link\s+in\s+bio/i,
  /drop\s+your\s+handle/i,
];

function containsBlockedKeyword(text, blockedKeywords) {
  const lowerText = text.toLowerCase();
  return blockedKeywords.some((keyword) => lowerText.includes(keyword));
}

function getWordCount(text) {
  return text
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean).length;
}

function scoreTweet(tweet) {
  let score = 0;
  const wordCount = getWordCount(tweet.text);

  if (wordCount >= 10 && wordCount <= 45) {
    score += 10;
  }

  if (tweet.text.includes("?")) {
    score += 8;
  }

  if (tweet.timestamp) {
    const ageMs = Date.now() - new Date(tweet.timestamp).getTime();
    const ageHours = ageMs / (1000 * 60 * 60);

    if (Number.isFinite(ageHours)) {
      if (ageHours <= 3) {
        score += 15;
      } else if (ageHours <= 12) {
        score += 8;
      }
    }
  }

  return score;
}

function filterCandidates(discoveredTweets, config, state) {
  const skipped = [];
  const accepted = [];

  for (const tweet of discoveredTweets) {
    const reasons = [];
    const lowerUsername = tweet.username.toLowerCase();
    const wordCount = getWordCount(tweet.text);

    if (state.repliedTweetUrls.includes(tweet.url)) {
      reasons.push("already replied");
    }

    if (state.previewedTweetUrls.includes(tweet.url)) {
      reasons.push("already previewed");
    }

    if (config.safety.blockedAuthors.includes(lowerUsername)) {
      reasons.push("blocked author");
    }

    if (wordCount < config.safety.minTweetWords) {
      reasons.push("tweet too short");
    }

    if (containsBlockedKeyword(tweet.text, config.safety.blockedKeywords)) {
      reasons.push("blocked keyword");
    }

    if (ENGAGEMENT_BAIT_PATTERNS.some((pattern) => pattern.test(tweet.text))) {
      reasons.push("engagement bait");
    }

    if (reasons.length > 0) {
      skipped.push({ tweet, reasons });
      continue;
    }

    accepted.push({
      ...tweet,
      score: scoreTweet(tweet),
    });
  }

  accepted.sort((left, right) => right.score - left.score);

  return {
    accepted,
    skipped,
  };
}

module.exports = {
  filterCandidates,
};
