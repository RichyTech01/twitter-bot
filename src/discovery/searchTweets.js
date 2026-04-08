function buildSearchUrl(query, tab) {
  return `https://x.com/search?q=${encodeURIComponent(
    query
  )}&src=typed_query&f=${tab}`;
}

function getUsernameFromTweetUrl(url) {
  const match = url.match(/x\.com\/([^/]+)\/status\/\d+/i);
  return match ? match[1] : "";
}

function getTweetIdFromUrl(url) {
  const match = url.match(/status\/(\d+)/i);
  return match ? match[1] : url;
}

async function extractTweet(article, query) {
  const tweetTextElement = await article.$('div[data-testid="tweetText"]');
  const tweetLink = await article.$('a[href*="/status/"]');

  if (!tweetTextElement || !tweetLink) {
    return null;
  }

  const text = await tweetTextElement.evaluate((node) =>
    (node.innerText || "").replace(/\s+/g, " ").trim()
  );

  if (!text) {
    return null;
  }

  const url = await tweetLink.evaluate((node) => node.href);
  const timeElement = await article.$("time");
  const timestamp = timeElement
    ? await timeElement.evaluate(
        (node) => node.getAttribute("datetime") || node.textContent || ""
      )
    : "";

  return {
    id: getTweetIdFromUrl(url),
    query,
    text,
    timestamp,
    url,
    username: getUsernameFromTweetUrl(url),
  };
}

async function searchTweetsForQuery(page, query, config) {
  const items = [];
  const seen = new Set();

  await page.goto(buildSearchUrl(query, config.searchTab), {
    timeout: 60000,
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(3500);

  let stablePasses = 0;
  let lastCount = 0;

  while (
    items.length < config.searchResultLimit &&
    stablePasses <= config.scrollPasses
  ) {
    const cards = await page.$$('article[data-testid="tweet"]');

    for (const card of cards) {
      const tweet = await extractTweet(card, query);

      if (!tweet || seen.has(tweet.url)) {
        continue;
      }

      seen.add(tweet.url);
      items.push(tweet);

      if (items.length >= config.searchResultLimit) {
        break;
      }
    }

    if (items.length === lastCount) {
      stablePasses += 1;
    } else {
      lastCount = items.length;
      stablePasses = 0;
    }

    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.6));
    await page.waitForTimeout(1800);
  }

  return items;
}

async function discoverTweets(page, config) {
  const collected = [];
  const seen = new Set();

  for (const query of config.twitter.topicQueries) {
    const queryResults = await searchTweetsForQuery(page, query, config.twitter);

    for (const tweet of queryResults) {
      if (!tweet.username || seen.has(tweet.url)) {
        continue;
      }

      seen.add(tweet.url);
      collected.push(tweet);
    }
  }

  return collected;
}

module.exports = {
  discoverTweets,
};
