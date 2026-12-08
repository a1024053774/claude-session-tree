# session-tree

[简体中文](README.md) | English

> [!IMPORTANT]
> **The new version is part of [CCSwift](https://github.com/a1024053774/CCSwift)**: a side panel of its own at the right of Claude's window, with the same groups and colours, plus account switching and live usage. [Download](https://github.com/a1024053774/CCSwift/releases/latest) · [Website](https://a1024053774.github.io/CCSwift/)
>
> This is the original Claude Code mod. It can still be installed; updates happen in CCSwift.

<p align="center"><a href="https://a1024053774.github.io/claude-session-tree/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/shots/hero-en-dark.png"><img src="docs/shots/hero-en-light.png" width="860" alt="170 sessions. One tree. On the left, the built-in sidebar as one long list; on the right, the session-tree pane with colour-coded Work, Research and Dev folders holding projects and sessions, with running and waiting-on-you dots"></picture></a></p>

A side pane for the Code tab in Claude's desktop app. The built-in sidebar has one level of groups, and those groups belong to the account, so they vanish when you switch accounts. session-tree arranges every Code session on your Mac as a tree: **group → subgroup → project → session**.

Product page, with a live demo on made-up data: <https://a1024053774.github.io/claude-session-tree/>

- **Four levels you edit**: create, rename, move up and delete groups and subgroups. Projects come from each session's folder; file a project once and its future sessions follow it
- **Colours**: folders and projects take one of 15 swatches or a `#RRGGBB`; a project without its own colour wears its folder's
- **Status**: 🟢 running, 🟠 finished but not opened yet (waiting on you), ○ seen. Folders and projects add both up, and one click filters to either
- **Real dates**: `14:32`, `Yesterday 14:32`, `11-25`, `2025-11-25`
- **Search** by session title or project name
- **Chinese and English**: the `EN / 中文` button in the pane switches; it follows the system language until you pick
- **Survives account switches**: settings live in `~/.claude/plugins/store/`, shared by every account; switch accounts with [CCSwift](https://github.com/a1024053774/CCSwift) and the pane stays the same
- Click a session title to open that session

On first run it creates Work / Research / Dev / Other and puts any built-in groups you had under Work. Delete what you don't need.

## Install

In a Claude Code terminal session:

```
/plugin install session-tree --marketplace a1024053774/claude-session-tree
```

Answer `y` to `Add marketplace?`, then pick the user scope (the first one; press Enter).

Or from a shell:

```bash
claude plugin install session-tree --marketplace a1024053774/claude-session-tree
```

Where `/plugin` isn't available in the desktop app: click **+** beside the prompt box → **Plugins** → **Add marketplace**, enter `a1024053774/claude-session-tree`, then **Add plugin**.

New sessions open the pane by themselves. Closed it? Type `/tree`.

## Update

When a new version is out (the `version` in `plugin.json` changed), update it in `/plugin`, or run these in a shell:

```bash
claude plugin marketplace update session-tree
```

```bash
claude plugin update session-tree@session-tree
```

New sessions pick up the new version.

## Known limits

- macOS desktop app only: the session list is read from `~/Library/Application Support/Claude/claude-code-sessions/`. That's the desktop app's own file format, not a public API; if an update changes it, the pane says it couldn't read sessions until the plugin is updated
- "Waiting on you" means a turn finished and you haven't opened the session since; a session waiting for you to approve a permission shows as running for now
- It's an extra pane, not a replacement for the built-in sidebar; archived sessions are left out

session-tree is not an Anthropic project.

## License

MIT
