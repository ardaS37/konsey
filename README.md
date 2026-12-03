# Konsey

Konsey is a Windows desktop workspace for Codex, Claude Code, and Google Antigravity. Run agents side by side, edit their projects, review Git changes, and preview a running web app in the same window.

![Terminal layout with the True Dark theme, an agent, and the code editor](docs/screenshots/terminal-true-dark.png)

## What you can do

- Split the workspace into up to eight agent panels. Agents can work in the same folder or in different projects. Review a reply before handing it off to another agent, and queue the handoff if the target agent is busy.
- Choose a project folder in the top bar to open its agents, chats, drafts, and Orchestrator team. When switching away from a running project, choose **Keep running in background** or **Stop and switch**. The project menu shows running agents and pending approvals. Use **Edit agent → Working folder** if a team member needs a different folder.
- Use **Agent teams** to create and manage separate groups in the same project. Each group keeps its own agents, chats, and Orchestrator roster. Collapse a group in the sidebar to hide its members. Switching groups stops their active turns and saves the session.
- Open **Orchestrator**, choose a lead agent and its workers, then send the lead a task. **Worker tasks** shows delegated work and subagents reported by the provider. Approve or decline requests from the panel when available.
- Use one model picker for all three providers. Konsey remembers reasoning effort, work mode, approval preferences, and tool settings per model. Claude Code also exposes Ultracode for supported models.
- Type `/` in the composer for shortcuts such as `/model`, `/effort`, `/plan`, `/permissions`, and `/orchestrator`. On supported Codex and Claude Code models, use the speed button or `/fast` to toggle Fast Mode. Use `/fast on` and `/fast off` to set it explicitly. Fast Mode can affect provider usage and billing.
- While an agent runs, **Enter** queues a message. Use **Steer** or **Ctrl+Enter** in the composer to send to the active turn, or to put the draft first in the queue if steering is unavailable. Use a queued message’s **Steer** button to send it from the queue. You can also edit, reorder, or remove queued messages. Approval cards include **Always allow** when the provider offers a persistent rule.
- Open a message’s **…** menu to branch from that point, edit and resend a user message, or regenerate an answer. Use the branch picker in the agent header to switch between versions. Branches share the project files and team. Konsey uses a native Codex fork when the exact turn is available and otherwise starts with recent saved text from that branch.
- Open **Usage** under the composer or type `/usage` to see the context window and, where reported, remaining account usage for the five-hour and weekly windows. Codex and Claude Code provide account limits. Antigravity context appears when its ACP session reports it.
- Browse and search project files, edit code, and compare saved changes in **Diff**. Right-click a file to open it with its default application or reveal it in Explorer. Open a running HTTP or HTTPS address, such as `http://localhost:3000`, in **Web**.
- Paste or drop files and images into the composer. Images are sent to models that support them. Text files are included as context, and other files up to 12 MB are stored locally for the agent to read.
- Open **Connections → Integrations** to add an HTTP or stdio MCP server, import a `SKILL.md` folder, or install a provider plugin.
- Use the composer’s **+** menu to add file or folder context, attach a sketch, set a goal, or enable browser and Windows computer tools. Konsey asks before performing each browser or computer action.
- Switch between **Terminal** and **Classic** in **Settings**. Each layout remembers its palette. Choose **Konsey** for a dark red palette with yellow accents. Other options include True Dark, Darcula, [Dracula](https://draculatheme.com/spec), and [Nord](https://www.nordtheme.com/docs/colors-and-palettes/). English is the default interface language. Select **Türkçe** to switch to Turkish.

![Classic layout with the Darcula theme, split agent panels, and a Git diff](docs/screenshots/classic-darcula-diff.png)

![Orchestrator chat and worker results in the red and gold Konsey theme](docs/screenshots/orchestrator.png)

The screenshots show the bundled sample project and example conversations.

## Run locally

Install **Node.js 22.12 or later** and **Git** on Windows. Clone the repository and run these commands:

```powershell
npm ci
npm start
```

Konsey uses the provider CLI installed on your machine and its existing login session. Sign in to the providers you use.

| Provider | Sign-in command |
| --- | --- |
| [Codex](https://learn.chatgpt.com/docs/app-server) | `codex login` |
| [Claude Code](https://code.claude.com/docs/en/cli-reference) | `claude auth login` |
| [Google Antigravity](https://antigravity.google/docs/ide/extensions/acp/) | `agy` |

Check **Connections** to see which CLIs Konsey can reach. Available models, reasoning levels, and automatic approval options depend on the provider and your account.

For **Attach Google Chrome**, open `chrome://inspect/#remote-debugging` in Chrome, allow remote debugging, and select a tab in Konsey. Konsey also has a separate browser window for agent tools. Windows computer use operates on the primary display.

## Development

- `npm run check` checks JavaScript syntax.
- `node --test example/src/format.test.js` runs the sample project’s tests.
- `npm run serve` starts the browser-based development interface. Desktop tools and the embedded preview use the Electron app.
- `npm run dist:win` builds an unsigned Windows x64 installer in `dist/`.

Konsey stores workspace settings, project paths, and chats in `%LOCALAPPDATA%\Konsey` on new installations. Existing Tezgah and Eksen workspaces continue to use their current folders.
