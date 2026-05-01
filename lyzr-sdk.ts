/**
 * GitClaw SDK with Lyzr AI Studio — improved TUI + session log
 *
 * Prerequisites:
 *   export LYZR_API_KEY="sk-default-..."
 *   export GITCLAW_LYZR_AGENT_ID="<your-agent-id>"
 *   export GITCLAW_AGENT_DIR="./agents/bug-fixer"   # optional
 *   export GITCLAW_PROMPT="..."                      # optional
 *
 * Run:
 *   npx tsx lyzr-sdk.ts
 *   npx tsx lyzr-sdk.ts "Fix Issue #2 in https://github.com/..."
 */

import { query } from "gitclaw";
import "dotenv/config";
import path from "node:path";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import chalk from "chalk";


const LYZR_API_KEY = process.env.LYZR_API_KEY;
if (!LYZR_API_KEY) {
	console.error(chalk.red("✖  LYZR_API_KEY is not set."));
	process.exit(1);
}
if (!process.env.OPENAI_API_KEY) {
	process.env.OPENAI_API_KEY = LYZR_API_KEY;
}

const LYZR_AGENT_ID = process.env.GITCLAW_LYZR_AGENT_ID;
if (!LYZR_AGENT_ID) {
	console.error(chalk.red("✖  GITCLAW_LYZR_AGENT_ID is not set."));
	process.exit(1);
}


const hr = (char = "─", width = 60) => chalk.dim(char.repeat(width));

function banner(agentName: string, agentDir: string, model: string) {
	console.log();
	console.log(hr("═"));
	console.log(chalk.bold.cyan("  GitClaw") + chalk.dim(" × ") + chalk.bold.magenta("Lyzr"));
	console.log(hr("─"));
	console.log(`  ${chalk.dim("agent")}   ${chalk.yellow(agentName)}`);
	console.log(`  ${chalk.dim("dir")}     ${chalk.dim(agentDir)}`);
	console.log(`  ${chalk.dim("model")}   ${chalk.dim(model)}`);
	console.log(hr("═"));
	console.log();
}

function saveSessionLog(prompt: string, lines: string[], costs: { totalRequests: number; totalInputTokens: number; totalOutputTokens: number; totalCostUsd: number }) {
	const outDir = path.join(process.cwd(), "output");
	mkdirSync(outDir, { recursive: true });

	const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
	const file = path.join(outDir, `session-${ts}.md`);

	const content = [
		`# Session — ${ts}`,
		``,
		`## Prompt`,
		``,
		prompt,
		``,
		`## Log`,
		``,
		"```",
		...lines,
		"```",
		``,
		`## Summary`,
		``,
		`| | |`,
		`|---|---|`,
		`| Requests | ${costs.totalRequests} |`,
		`| Input tokens | ${costs.totalInputTokens} |`,
		`| Output tokens | ${costs.totalOutputTokens} |`,
		`| Cost | $${costs.totalCostUsd.toFixed(4)} |`,
		``,
	].join("\n");

	writeFileSync(file, content, "utf8");
	return file;
}


type Segment =
	| { type: "prose"; text: string }
	| { type: "tool_call"; name: string; args: Record<string, unknown> }
	| { type: "tool_response"; content: string };

function parseAgentOutput(raw: string): Segment[] {
	const segments: Segment[] = [];
	// Split on <tool_call>, </tool_call>, <tool_response>, </tool_response>
	const parts = raw.split(/(<tool_call>|<\/tool_call>|<tool_response>|<\/tool_response>)/);

	let mode: "prose" | "tool_call" | "tool_response" = "prose";
	let buf = "";

	for (const part of parts) {
		if (part === "<tool_call>") {
			if (buf.trim()) segments.push({ type: "prose", text: buf });
			buf = "";
			mode = "tool_call";
		} else if (part === "</tool_call>") {
			try {
				const parsed = JSON.parse(buf.trim());
				segments.push({ type: "tool_call", name: parsed.name ?? "?", args: parsed.arguments ?? {} });
			} catch {
				segments.push({ type: "prose", text: buf });
			}
			buf = "";
			mode = "prose";
		} else if (part === "<tool_response>") {
			if (buf.trim()) segments.push({ type: "prose", text: buf });
			buf = "";
			mode = "tool_response";
		} else if (part === "</tool_response>") {
			segments.push({ type: "tool_response", content: buf.trim() });
			buf = "";
			mode = "prose";
		} else {
			buf += part;
		}
	}
	if (buf.trim()) segments.push({ type: "prose", text: buf });

	return segments;
}

function renderAgentResponse(raw: string): void {
	const segments = parseAgentOutput(raw);
	let hasContent = false;

	for (const seg of segments) {
		if (seg.type === "prose") {
			const text = seg.text.trim();
			if (!text) continue;
			if (!hasContent) {
				console.log(chalk.cyan("\n  Agent ›"));
				hasContent = true;
			}
			// Indent and wrap each line
			for (const line of text.split("\n")) {
				console.log("  " + chalk.white(line));
			}
		} else if (seg.type === "tool_call") {
			const argsStr = JSON.stringify(seg.args);
			const preview = argsStr.length > 100 ? argsStr.slice(0, 100) + "…" : argsStr;
			console.log();
			console.log(
				chalk.bold.blue("  ⚙  call  ") +
				chalk.bold(seg.name) +
				chalk.dim("(") +
				chalk.gray(preview) +
				chalk.dim(")")
			);
		} else if (seg.type === "tool_response") {
			const preview = seg.content.length > 200 ? seg.content.slice(0, 200) + "…" : seg.content;
			console.log(chalk.green("  ✔  resp  ") + chalk.gray(preview));
		}
	}
}


function resolveAgentDir(): { dir: string; name: string } {
	const candidates = [
		process.env.GITCLAW_AGENT_DIR,
		path.join(process.cwd(), "agents", "assistant"),
		path.join(process.env.HOME ?? process.env.USERPROFILE ?? "", "assistant"),
	].filter((d): d is string => Boolean(d));

	for (const dir of candidates) {
		if (existsSync(path.join(dir, "agent.yaml"))) {
			const name = path.basename(dir);
			return { dir, name };
		}
	}

	console.error(chalk.red("\n✖  Could not find agent.yaml. Checked:"));
	for (const dir of candidates) console.error(chalk.dim(`   ${dir}`));
	console.error(chalk.dim("   Set GITCLAW_AGENT_DIR to your agent folder.\n"));
	process.exit(1);
}


async function resolvePrompt(): Promise<string> {
	const cli = process.argv.slice(2).join(" ").trim();
	if (cli) return cli;

	if (process.env.GITCLAW_PROMPT?.trim()) return process.env.GITCLAW_PROMPT.trim();

	console.log(chalk.dim("  No prompt detected. Enter it below.\n"));
	const rl = createInterface({ input, output });
	const answer = (await rl.question(chalk.cyan("  Ask the assistant: "))).trim();
	rl.close();

	if (!answer) {
		console.error(chalk.red("✖  Prompt cannot be empty."));
		process.exit(1);
	}
	return answer;
}


function resolveWorkspace(prompt: string): string {
	// Extract repo name from a GitHub URL in the prompt, e.g. "github.com/org/repo-name"
	const match = prompt.match(/github\.com\/[^/\s]+\/([^/\s]+)/i);
	const repoName = match ? match[1].replace(/\.git$/, "") : "workspace";
	const ts = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
	const dir = path.join(process.cwd(), "output", `${repoName}-${ts}`);
	mkdirSync(dir, { recursive: true });
	return dir;
}


async function main() {
	const { dir: agentDir, name: agentName } = resolveAgentDir();
	const rawPrompt = await resolvePrompt();
	const workspace = resolveWorkspace(rawPrompt);

	// Inject the workspace path so the agent clones there instead of /tmp
	const prompt = `Workspace: ${workspace}\n\n${rawPrompt}`;

	const model = `lyzr:${LYZR_AGENT_ID}@https://agent-prod.studio.lyzr.ai/v4`;
	// false = tools enabled (default). Set GITCLAW_PURE_CHAT=1 to disable tools.
	const pureChatMode = process.env.GITCLAW_PURE_CHAT === "1";

	banner(agentName, agentDir, model);

	console.log(chalk.dim("  Prompt: ") + chalk.white(rawPrompt.slice(0, 120) + (rawPrompt.length > 120 ? "…" : "")));
	console.log(chalk.dim("  workspace ") + chalk.underline(workspace));
	console.log();

	const result = query({
		prompt,
		dir: agentDir,
		model,
		replaceBuiltinTools: pureChatMode,
		constraints: { temperature: 0.7, maxTokens: 2000 },
		maxTurns: 5,
	});

	const logLines: string[] = [];
	let finalAssistantText = "";
	let finalThinkingText = "";
	let streamBuffer = "";
	let inStream = false;

	for await (const msg of result) {
		switch (msg.type) {
			case "system": {
				const line = `[${msg.subtype}] ${msg.content}`;
				logLines.push(line);
				console.log(chalk.dim(`  › ${msg.subtype}: `) + chalk.gray(msg.content));
				break;
			}

			case "delta":
				// Buffer silently — we render after the full message arrives
				// so we can parse and strip <tool_call> XML before display.
				streamBuffer += msg.content;
				if (!inStream) {
					process.stdout.write(chalk.dim("  …"));
					inStream = true;
				}
				break;

			case "assistant": {
				if (inStream) {
					// Clear the "…" spinner line
					process.stdout.write("\r" + " ".repeat(5) + "\r");
					inStream = false;
				}
				finalAssistantText = msg.content?.trim() ?? "";
				finalThinkingText = msg.thinking?.trim() ?? "";

				// Prefer full message text; fall back to buffered stream
				const fullText = finalAssistantText || streamBuffer;
				if (fullText) {
					renderAgentResponse(fullText);
				} else if (finalThinkingText) {
					console.log(chalk.yellow("\n  Thinking › ") + chalk.dim(finalThinkingText.slice(0, 400)));
				}
				if (process.env.GITCLAW_DEBUG === "1") {
					console.log(chalk.dim(`\n  [debug] stop=${msg.stopReason} provider=${msg.provider} model=${msg.model}`));
				}
				if (msg.usage) {
					console.log(chalk.dim(`\n  tokens  ${msg.usage.inputTokens} in / ${msg.usage.outputTokens} out`));
				}
				logLines.push(finalAssistantText || finalThinkingText);
				break;
			}

			case "tool_use": {
				const args = JSON.stringify(msg.args ?? {});
				const preview = args.length > 80 ? args.slice(0, 80) + "…" : args;
				const line = `[tool] ${msg.toolName}(${preview})`;
				logLines.push(line);
				console.log();
				console.log(
					chalk.bold.blue("  ⚙  tool  ") +
					chalk.bold(msg.toolName) +
					chalk.dim("(") +
					chalk.gray(preview) +
					chalk.dim(")")
				);
				break;
			}

			case "tool_result": {
				const preview = msg.content.slice(0, 160);
				const truncated = msg.content.length > 160;
				logLines.push(`[result] ${msg.toolName}: ${preview}`);
				console.log(
					chalk.green("  ✔  result ") +
					chalk.dim(msg.toolName + ": ") +
					chalk.gray(preview + (truncated ? chalk.dim(" …") : ""))
				);
				break;
			}

			default:
				logLines.push(JSON.stringify(msg).slice(0, 200));
				console.log(chalk.dim(`  [${msg.type}] `) + chalk.gray(JSON.stringify(msg).slice(0, 200)));
		}
	}

	if (!finalAssistantText && !streamBuffer.trim()) {
		console.log(chalk.yellow("\n  ⚠  No response. Retrying with fallback prompt…\n"));

		const retryResult = query({
			prompt: `${prompt}\n\nYou must respond with at least one plain-text sentence.`,
			dir: agentDir,
			model,
			replaceBuiltinTools: pureChatMode,
			constraints: { temperature: 0.2, maxTokens: 300 },
			maxTurns: 1,
		});

		let retryText = "";
		for await (const msg of retryResult) {
			if (msg.type === "delta") retryText += msg.content;
			if (msg.type === "assistant" && msg.content?.trim()) retryText = msg.content.trim();
		}

		if (retryText.trim()) {
			console.log(chalk.cyan("  Retry › ") + chalk.white(retryText.trim()));
			logLines.push(`[retry] ${retryText.trim()}`);
		} else {
			console.log(chalk.red("  ✖  Retry also returned empty output.\n"));
			console.log(chalk.dim("  Troubleshooting:"));
			console.log(chalk.dim("  1. Verify your Lyzr agent has a response behavior configured."));
			console.log(chalk.dim("  2. Check Lyzr Studio logs for this agent ID."));
			console.log(chalk.dim('  3. Try: npx tsx lyzr-sdk.ts "Reply with one sentence about your role"'));
		}
	}

	const costs = result.costs();
	const savedTo = saveSessionLog(prompt, logLines, costs);

	console.log();
	console.log(hr("─"));
	console.log(chalk.bold("  Session Summary"));
	console.log(hr("─"));
	console.log(`  ${chalk.dim("requests")}  ${chalk.white(String(costs.totalRequests))}`);
	console.log(`  ${chalk.dim("tokens")}    ${chalk.white(costs.totalInputTokens + " in")} ${chalk.dim("/")} ${chalk.white(costs.totalOutputTokens + " out")}`);
	console.log(`  ${chalk.dim("cost")}      ${chalk.green("$" + costs.totalCostUsd.toFixed(4))}`);
	console.log(hr("─"));
	console.log(`  ${chalk.dim("log saved")} ${chalk.underline(savedTo)}`);
	console.log(`  ${chalk.dim("workspace")} ${chalk.underline(workspace)}`);
	console.log(hr("═"));
	console.log();
}

main().catch((err) => {
	console.error(chalk.red("\n✖  Fatal error:"), err.message ?? err);
	process.exit(1);
});
