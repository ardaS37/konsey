# Konsey

Konsey is a desktop workspace for coding agents and API models on Windows and Linux. Run agents side by side, edit their projects, review Git changes, and preview a running web app in the same window.

![Terminal layout with the True Dark theme, an agent, and the code editor](docs/screenshots/terminal-true-dark.png)

## What you can do

- Split the workspace into up to eight agent panels. Agents can work in the same folder or in different projects. Review a reply before handing it off to another agent, and queue the handoff if the target agent is busy.
- Choose a project folder in the top bar to open its agents, chats, drafts, and Orchestrator team. When switching away from a running project, choose **Keep running in background** or **Stop and switch**. The project menu shows running agents and pending approvals. Use **Edit agent → Working folder** if a team member needs a different folder.
- Use **Agent teams** to create and manage separate groups in the same project. Each group keeps its own agents, chats, and Orchestrator roster. Collapse a group in the sidebar to hide its members. Switching groups stops their active turns and saves the session.
- Open **Orchestrator**, choose a lead agent and its workers, then send the lead a task. **Worker tasks** shows delegated work and subagents reported by the provider. Approve or decline requests from the panel when available.
- Open **Council messages** from the agent toolbar to follow team posts, direct messages and proposed decisions. Send a message from the same panel or ask an agent to check its Council inbox during a turn.
- Use one model picker across providers. Konsey remembers reasoning effort, work mode, and tool settings per model. Claude Code exposes Ultracode for supported models. OpenCode uses its own permission configuration.
- Type `/` in the composer for shortcuts such as `/model`, `/effort`, `/plan`, `/permissions`, and `/orchestrator`. On supported Codex and Claude Code models, use the speed button or `/fast` to toggle Fast Mode. Use `/fast on` and `/fast off` to set it explicitly. Fast Mode can affect provider usage and billing.
- While an agent runs, **Enter** queues a message. Use **Steer** or **Ctrl+Enter** in the composer to send to the active turn, or to put the draft first in the queue if steering is unavailable. Use a queued message’s **Steer** button to send it from the queue. Claude reads a steering message after the current tool calls finish, or at the start of its next turn if the current turn finishes first. You can also edit, reorder, or remove queued messages.
- Answer Codex and Claude Code questions in the chat or in **Worker tasks**. Question cards support free text and multiple selections when the provider offers them. Approval cards include **Always allow** when the provider offers a persistent rule.
- Open a message’s **…** menu to branch from that point, edit and resend a user message, or regenerate an answer. Use the branch picker in the agent header to switch between versions. Branches share the project files and team. Konsey uses a native Codex fork when the exact turn is available and otherwise starts with recent saved text from that branch.
- Open **Usage** under the composer or type `/usage` to see context and provider-reported account limits. OpenCode also reports the session cost in USD when available.
- Browse and search project files, edit code, and compare saved changes in **Diff**. Right-click a file to open it with its default application or reveal it in Explorer. Open a running HTTP or HTTPS address, such as `http://localhost:3000`, in **Web**.
- Create a Git worktree from the project menu or when adding a coding agent. Konsey creates a branch at the current HEAD and opens the worktree as a separate project with its own Diff. Use the project menu to remove a project from Konsey while keeping its folder on disk. To delete a team and its conversations, open **Agent teams → Edit team**.
- Use **Search conversations** in the project menu or press Ctrl+Shift+F to find saved messages, chat branches, and worker tasks across teams. **Test and build** stores project commands and displays their duration, exit code, and output. **Task templates** save a prompt, roles from the current team, and an optional test command.
- Open **Compare models** in the project menu to send the same prompt to multiple models and compare their responses, elapsed time, and reported cost. Enable separate Git worktrees to compare coding changes.
- Open **Terminal** from the top bar or press Ctrl + backtick. Choose an installed shell and use **+** to open a terminal in the current project folder. Open multiple tabs and hide the panel while their shells keep running.
- Install and configure the [Google Colab CLI](https://github.com/googlecolab/google-colab-cli) to use Colab runtimes from Konsey. Create or select a runtime with `colab new` and `colab status` in a regular shell, then choose **Google Colab** in the terminal profile picker to open `colab console`. Agents with shell access can also use commands such as `colab exec -f train.py` and `colab download`.
- Paste or drop files and images into the composer. Images are sent to models that support them. Text files are included as context, and other files up to 12 MB are stored locally for the agent to read.
- Open **Connections → Integrations** to add an HTTP or stdio MCP server, import a `SKILL.md` folder, or install a provider plugin.
- Use the composer’s **+** menu to add file or folder context, attach a sketch, set a goal, or enable browser and Windows computer tools. Konsey asks before performing each browser or computer action.
- Switch between **Terminal** and **Classic** in **Settings**. Each layout remembers its palette. Choose **Konsey** for a dark red palette with yellow accents. Other options include True Dark, Darcula, [Dracula](https://draculatheme.com/spec), and [Nord](https://www.nordtheme.com/docs/colors-and-palettes/). English is the default interface language. Select **Türkçe** to switch to Turkish.

![Classic layout with the Darcula theme, split agent panels, and a Git diff](docs/screenshots/classic-darcula-diff.png)

![Orchestrator chat and worker results in the red and gold Konsey theme](docs/screenshots/orchestrator.png)

The screenshots show the bundled sample project and example conversations.

Choose **Light** or **Dark** under **Theme mode** in Settings. The mode applies to every color palette, including **True Black / True White**, while Terminal and Classic remember their own palette. Use **Open in VS Code** from the project menu or a file’s context menu in the desktop app. Under **Connections → Local model settings**, configure your running Ollama or LM Studio server. The default OpenAI-compatible URLs are `http://127.0.0.1:11434/v1` for Ollama and `http://127.0.0.1:1234/v1` for LM Studio.

## Council MCP

Konsey connects its MCP-capable CLI agents to the team automatically. In a Code turn, ask an agent to find a teammate with `council_members`, contact them with `council_send`, or check `council_inbox`. Messages stay in the team inbox until recipients read it during a running or later turn. Sending a message leaves idle agents idle. Direct messages are visible to their sender, recipient and the user in the workspace. Each team keeps its latest 300 messages.

Use `council_propose` to name the voters for a specific decision and `council_vote` to respond. The proposer endorses the proposal automatically. All named voters must approve for the decision to become agreed. A rejection closes the proposal. `council_decisions` shows the current status and each recorded vote.

The MCP also provides project information, task and template names, file browsing and reading, and Git changes and diffs. The built-in bridge continues to offer the selected Orchestrator workers and enabled desktop tools under their existing permissions. Plan turns have read-only Council tools when the provider loads the built-in MCP. Copilot loads the bridge in Code mode. Direct API models and Muse do not load the bridge.

For an external Codex client, run this once from the source checkout and start a new Codex session.

```powershell
codex mcp add konsey -- node (Resolve-Path .\lib\council-stdio.mjs).Path
```

Keep Konsey open while calling tools. Start with `council_projects`, then pass the returned `project_id` and `team_id` to the other tools. The external client participates as **Codex MCP** and uses the same team inbox and decisions as the desktop app. If Konsey runs with a custom data directory, append that absolute directory path to the stdio command. Konsey's worker dispatch and approval-driven desktop controls are available in its own agent turns.

## Install Konsey

Download the x64 installer for your system from the [latest GitHub release](https://github.com/ardaS37/konsey/releases/latest).

| System | Package | Install |
| --- | --- | --- |
| Windows 11 | `Konsey-Setup-*-x64.exe` | Run the installer, then open Konsey from Start. The installer is unsigned. |
| Fedora | `Konsey-*-x86_64.rpm` | Run `sudo dnf install ./Konsey-*-x86_64.rpm` in the download folder. |
| Ubuntu 20.04 and 26.04 | `Konsey-*-amd64.deb` | Run `sudo apt install ./Konsey-*-amd64.deb` in the download folder. |

Install and sign in to any provider CLI you want to use. The packages include the Konsey desktop app and its example project.

## Run locally

Install **Node.js 22.12 or later** and **Git** on Windows or Linux. Clone the repository and run these commands.

```sh
npm ci
npm start
```

On Windows, double-click `Konsey.vbs` after running `npm ci` to open the desktop window without a terminal.

Konsey uses the provider CLI installed on your machine and its existing login session. Sign in to the providers you use.

| Provider | Sign-in command |
| --- | --- |
| [Codex](https://learn.chatgpt.com/docs/app-server) | `codex login` |
| [Claude Code](https://code.claude.com/docs/en/cli-reference) | `claude auth login` |
| [Google Antigravity](https://antigravity.google/docs/ide/extensions/acp/) | `agy` |
| [OpenCode](https://opencode.ai/docs/cli/acp/) | `opencode auth login` |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli) | `copilot login` |
| [Grok Build](https://docs.grok.com/build/cli/headless-scripting) | `grok login` |
| [Kimi Code](https://moonshotai.github.io/kimi-code/en/reference/kimi-command.html) | `kimi login` |
| [Muse Code](https://dev.meta.ai/docs/muse-code/auth) | `muse login` |

Check **Connections** to see which CLIs Konsey can reach. Available models, reasoning levels, and automatic approval options depend on the provider and your account.

GitHub Copilot uses the local CLI’s [ACP connection](https://docs.github.com/en/copilot/reference/copilot-cli-reference/acp-server). After signing in, use **Connections → Refresh** and choose **GitHub Copilot** as the agent provider or select one of its models. Copilot supports session continuation, Plan Mode, and interactive tool approvals in Konsey.

OpenCode uses the installed CLI, existing sign-ins, and each project's OpenCode configuration. Open **Connections → OpenCode settings** to specify the executable path, paste or import a JSON override, and add API tokens as environment variables. Use `{env:OPENAI_API_KEY}` in JSON to reference a saved token. The desktop app encrypts saved settings using Windows' credential protection or the Linux system keyring. On Linux without a supported keyring, manual settings stay in memory for the current app session.

Open **Settings → API connections** to manage keys for Google AI Studio, DeepSeek, Perplexity, Refuseless, Higgsfield, and ElevenLabs. Konsey encrypts stored keys using the operating system’s credential protection. On Linux without a system keyring, keys stay in memory for the current session. [Google AI Studio API keys](https://aistudio.google.com/apikey) · [Higgsfield API keys](https://open.higgsfield.ai/api-keys) · [ElevenLabs API keys](https://elevenlabs.io/docs/overview/administration/workspaces/api-keys)

Use the same panel to choose the existing CLI sign-in or an optional credential for Codex, Claude Code, and Antigravity. Codex accepts an OpenAI API key or a Codex access token. Claude Code accepts an Anthropic API key or a `claude setup-token` credential. Antigravity accepts a Gemini API key and keeps its API-key sessions in a separate CLI profile. [Codex authentication](https://learn.chatgpt.com/docs/auth) · [Claude Code authentication](https://code.claude.com/docs/en/authentication) · [Antigravity CLI authentication](https://antigravity.google/docs/install/)

Google AI Studio, DeepSeek, Perplexity, and Refuseless provide model selection and streaming chats over their APIs. Use the editor and attachments to work with project files alongside those chats. The **Microsoft Copilot** entry under **Connections** opens Microsoft’s website using your browser session. [Gemini API](https://ai.google.dev/gemini-api/docs/openai) · [DeepSeek API](https://api-docs.deepseek.com/) · [Perplexity Orchestrator API](https://docs.perplexity.ai/api-reference/gateway-chat-completions-post) · [Refuseless API](https://refuseless.com/) · [Microsoft Copilot](https://copilot.microsoft.com/)

In **Connections → NotebookLM**, save a notebook link and open it with your Google browser session. In **Connections → Obsidian**, select your local vault folder. In the composer, use **+ → Obsidian note** to search that vault and attach a Markdown note to your draft. You can also open the note in Obsidian from the same picker. [NotebookLM](https://notebooklm.google.com/) · [Obsidian URI](https://help.obsidian.md/Extending+Obsidian/Obsidian+URI)

Open **Settings → Computer and browser controls** to choose an agent, configure its model’s browser and computer tools, and attach or detach a Chrome tab. Konsey asks for approval for each action performed through these tools. For **Attach Google Chrome**, allow remote debugging from `chrome://inspect/#remote-debugging` in Chrome, then select a tab in Konsey. Konsey also provides a separate browser window on Windows and Linux. Computer use is available on Windows.

## Development

- `npm run check` checks JavaScript syntax.
- `node --test example/src/format.test.js` runs the sample project’s tests.
- `npm run serve` starts the browser-based development interface. Desktop tools and the embedded preview use the Electron app.
- `npm run dist:win` builds an unsigned Windows x64 installer in `dist/`.
- `npm run dist:linux` builds x86-64 AppImage, Debian, and RPM packages in `dist/` from a Linux build environment. Install the `rpm` build tools for `rpmbuild` when building RPMs. `npm run dist:rpm` builds just the RPM for Fedora.

Konsey stores workspace settings, project paths, and chats in `%LOCALAPPDATA%\Konsey` on Windows and `$XDG_DATA_HOME/konsey` on Linux. The Linux default is `~/.local/share/konsey`. Existing Tezgah and Eksen workspaces continue to use their current folders.
