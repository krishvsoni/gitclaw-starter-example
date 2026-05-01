import 'dotenv/config';

const url = 'https://agent-prod.studio.lyzr.ai/v4/chat/completions';
const body = {
  model: process.env.GITCLAW_LYZR_AGENT_ID,
  messages: [{ role: 'user', content: 'Reply with exactly one sentence about your role.' }],
  temperature: 0.2,
  max_tokens: 100,
};

const res = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${process.env.LYZR_API_KEY}`,
  },
  body: JSON.stringify(body),
});

const text = await res.text();
console.log('status', res.status);
console.log(text.slice(0, 1200));