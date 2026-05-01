# Memory

## Quick Test Playbook

1. Verify env vars are present in `.env`:
	- `LYZR_API_KEY`
	- `GITCLAW_LYZR_AGENT_ID`
2. Run from project root:
	- `node lyzr-sdk.ts`
3. Expected healthy output:
	- `Agent assistant started`
	- no `ENOENT` for `agent.yaml`
	- `Session Summary` with at least `Total requests: 1`

## Agent Directory Resolution

The script resolves agent directory in this order:
1. `GITCLAW_AGENT_DIR`
2. `./agents/assistant`
3. `~/assistant`

Use `GITCLAW_AGENT_DIR` when testing a different agent profile.

## Public Repo Test Candidates

Use small public repos for faster testing:
1. `https://github.com/vercel/ms`
2. `https://github.com/chalk/chalk`
3. `https://github.com/sindresorhus/ky`

Clone into a temporary folder and point `dir` to the cloned repo if you want repository-aware responses.

## Smoke Prompts

1. `Summarize this repository in 5 bullets.`
2. `List top 3 risks and unknowns before making changes.`
3. `Create a step-by-step plan to add one small feature.`

## Known Failure Mode

If output shows `Total requests: 1` but `Tokens: 0 in / 0 out` and blank `Agent:` content:
1. This usually indicates agent-side response configuration issue in Lyzr Studio.
2. Check that the target Lyzr agent actually produces plain-text replies.
3. Check run logs in Lyzr Studio for blocked/empty completions.
4. Use strict test prompt: `Reply with exactly one sentence about your role.`
