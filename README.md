# AI Twitter Growth Automation

This branch starts the migration away from the legacy impression bot into a topical AI reply system.

## What it does

- Finds tweets from configured topic queries on X/Twitter
- Filters low-quality or risky candidates
- Generates reply drafts in a configurable mode such as `funny` or `relatable`
- Runs in `preview` mode by default so you can inspect replies before enabling auto-posting

## Commands

```bash
npm start
```

Legacy bot:

```bash
npm run start:legacy
```

## Setup

1. Copy `.env.example` to `.env`
2. Set `TOPIC_QUERIES` to your niche
3. Set `RESPONSE_MODE` to `funny`, `relatable`, or `insightful`
4. Keep `POST_MODE=preview` until the replies look consistently right
5. If you want model-generated replies, set `OPENAI_API_KEY`
6. Start Chrome with remote debugging and log into X before running the bot

## Notes

- `preview` mode records drafted replies in `data/ai-growth-state.json`
- `auto` mode only runs when `OPENAI_API_KEY` is configured
- The old `index.js` bot is still present for reference
