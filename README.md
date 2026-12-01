# session-tree · Claude 会话树

Claude 桌面端（Code 页）的一个侧边面板。原生侧边栏只有一层分组，而且分组跟账号走，切换账号就没了。这个面板把本机所有 Code 会话排成一棵树：

**父组 → 子组 → 项目 → 会话**

- 父组、子组可以自己建、改名、上移、删除，颜色从色板里挑，也能填 `#RRGGBB`
- 项目按工作目录自动归类；把项目放进某个组一次，以后它的新会话自动归位。项目也能单独设颜色
- 状态点：🟢 正在跑，🟠 跑完了你还没看（等你回复），○ 已看过；文件夹和项目上会汇总这两个数
- 顶部一键筛选「运行中」「等你回复」，还有搜索框
- 时间显示真实日期：`14:32`、`昨天 14:32`、`11-25`
- 点会话标题跳到那个会话
- 配置存在 `~/.claude/plugins/store/` 里，所有账号共用；配合 [CCSwift](https://github.com/a1024053774/CCSwift) 切换账号，面板不变

首次打开会建好 Work / Research / Dev / Other 四个父组，并把你已有的原生分组放到 Work 下面；不需要的直接删。

## 安装

在终端里的 Claude Code 会话中：

```
/plugin install session-tree --marketplace a1024053774/claude-session-tree
```

出现 `Add marketplace?` 时输入 `y`，范围选 user（第一个，回车即可）。

或者在 shell 里：

```bash
claude plugin install session-tree --marketplace a1024053774/claude-session-tree
```

桌面端里 `/plugin` 不可用时：点输入框旁的 **+** → **Plugins** → **Add marketplace**，填 `a1024053774/claude-session-tree`，再 **Add plugin**。

装好后，新开的会话会自动打开面板；关掉了输入 `/tree` 重新打开。

## 更新

作者发新版（`plugin.json` 的 `version` 变了）后，在 `/plugin` 里更新，或在 shell 里依次运行：

```bash
claude plugin marketplace update session-tree
```

```bash
claude plugin update session-tree@session-tree
```

更新后新开的会话生效。

## 已知限制

- 只支持 macOS 版 Claude 桌面端：会话列表读自 `~/Library/Application Support/Claude/claude-code-sessions/`。这是桌面端自己的文件格式，不是公开接口，桌面端升级改了格式时面板会显示「读取会话失败」，需要更新插件
- 「等你回复」指一轮跑完、你还没点开看的会话；正在等你批准权限的会话目前显示为「运行中」
- 面板是另加的一块，不替换原生侧边栏；已归档的会话不显示

## 许可

MIT
