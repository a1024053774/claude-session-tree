import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type { Filter, Folder, Lang, Pending, SessionRow, SessionStatus, Sessions, TreeConfig } from '../types'

const PANE = 'session-tree'
const STORE_KEY = 'config'
const NONE = '_none'
/** A turn with no activity for this long is not counted as running (a crash leaves no end mark). */
const STALE_RUN_MS = 30 * 60 * 1000
const SHOWN_SESSIONS = 5

// ---- colours ----------------------------------------------------------------

/** The picker's swatches, in rainbow order. */
const SWATCHES: readonly { name: string; en: string; hex: string }[] = [
  { name: '红', en: 'Red', hex: '#ef4444' },
  { name: '橙', en: 'Orange', hex: '#f97316' },
  { name: '琥珀', en: 'Amber', hex: '#f59e0b' },
  { name: '黄', en: 'Yellow', hex: '#eab308' },
  { name: '青柠', en: 'Lime', hex: '#84cc16' },
  { name: '绿', en: 'Green', hex: '#22c55e' },
  { name: '青', en: 'Teal', hex: '#14b8a6' },
  { name: '天蓝', en: 'Sky', hex: '#0ea5e9' },
  { name: '蓝', en: 'Blue', hex: '#3b82f6' },
  { name: '靛', en: 'Indigo', hex: '#6366f1' },
  { name: '紫', en: 'Purple', hex: '#a855f7' },
  { name: '粉', en: 'Pink', hex: '#ec4899' },
  { name: '玫红', en: 'Rose', hex: '#f43f5e' },
  { name: '棕', en: 'Brown', hex: '#a16207' },
  { name: '灰', en: 'Grey', hex: '#9ca3af' },
]
const swatchAt = (i: number) => SWATCHES[(i * 5) % SWATCHES.length]?.hex ?? '#3b82f6'
const isHex = (text: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(text)

const STATUS: Record<SessionStatus, { color: string; mark: string }> = {
  running: { color: '#22c55e', mark: '●' },
  yours: { color: '#f97316', mark: '●' },
  idle: { color: '#9ca3af', mark: '○' },
}

// ---- language -----------------------------------------------------------------



const STRINGS = {
  zh: {
    title: '会话树',
    opened: '会话树已打开。',
    commandHelp: '打开会话树面板',
    untitled: '(未命名)',
    scratch: '临时对话',
    unfiled: '未分组',
    yesterday: '昨天',
    noIndex: '找不到 Claude 的本地会话索引',
    readFailed: '读取会话失败：',
    all: '全部',
    running: '运行中',
    yours: '等你回复',
    edit: '编辑',
    done: '完成',
    addTop: '＋父组',
    addChild: '＋子组',
    color: '颜色',
    up: '上移',
    rename: '改名',
    remove: '删除',
    moveTo: '移动到…',
    putIn: '放到：',
    cancel: '取消',
    ok: '确定',
    customHex: '自定义 #RRGGBB，回车',
    useColor: '用这个色',
    followFolder: '跟随文件夹',
    current: ' · 当前',
    collapse: '收起',
    showMore: (n: number) => `展开其余 ${n} 个`,
    projects: (n: number) => ` ${n} 个项目`,
    search: '搜索会话标题或项目名',
    searchGo: '搜索',
    legendRun: ' 正在跑　',
    legendYours: ' 跑完了你还没看　',
    legendIdle: '○ 已看过　· 点标题跳转',
    newName: '新名字，回车确定',
    newChild: (name: string) => `「${name}」下的新子组名，回车确定`,
    newTop: '新父组名，回车确定',
    unfiledHint: '新项目先落在这里。点「编辑」，再点项目旁的「移动到…」放进文件夹；以后这个项目的新会话会自动归位。',
    empty: '还是空的。编辑模式下用项目旁的「移动到…」放进来。',
    noMatch: '没有符合条件的会话。',
    switchTo: 'EN',
    refresh: '刷新',
    switchLabel: 'Switch to English',
  },
  en: {
    title: 'Session tree',
    opened: 'Session tree opened.',
    commandHelp: 'Open the session tree pane',
    untitled: '(untitled)',
    scratch: 'Scratch chats',
    unfiled: 'Unfiled',
    yesterday: 'Yesterday',
    noIndex: "Can't find Claude's local session index",
    readFailed: "Couldn't read sessions: ",
    all: 'All',
    running: 'Running',
    yours: 'Waiting on you',
    edit: 'Edit',
    done: 'Done',
    addTop: '+ Group',
    addChild: '+ Subgroup',
    color: 'Colour',
    up: 'Move up',
    rename: 'Rename',
    remove: 'Delete',
    moveTo: 'Move to…',
    putIn: 'Put in:',
    cancel: 'Cancel',
    ok: 'OK',
    customHex: 'Custom #RRGGBB, Enter',
    useColor: 'Use colour',
    followFolder: 'Same as folder',
    current: ' · this one',
    collapse: 'Show fewer',
    showMore: (n: number) => `Show ${n} more`,
    projects: (n: number) => ` ${n} ${n === 1 ? 'project' : 'projects'}`,
    search: 'Search session titles or project names',
    searchGo: 'Search',
    legendRun: ' running   ',
    legendYours: ' finished, not opened yet   ',
    legendIdle: '○ seen   · click a title to open it',
    newName: 'New name, Enter to save',
    newChild: (name: string) => `New subgroup in “${name}”, Enter to save`,
    newTop: 'New group name, Enter to save',
    unfiledHint: 'New projects land here. Click Edit, then Move to… beside a project; its future sessions follow it.',
    empty: 'Empty. In Edit mode, use Move to… beside a project.',
    noMatch: 'No sessions match.',
    switchTo: '中文',
    refresh: 'Refresh',
    switchLabel: '切换到中文',
  },
} satisfies Record<Lang, Record<string, unknown>>

/** The system's language when the person has not picked one: Chinese for zh-*, else English. */
async function systemLang($: EngineInterface): Promise<Lang> {
  const value = (await $.env.get('LC_ALL')) || (await $.env.get('LC_MESSAGES')) || (await $.env.get('LANG'))
  return value ? (/^zh/i.test(value) ? 'zh' : 'en') : 'zh'
}

// ---- state ------------------------------------------------------------------

const EMPTY: TreeConfig = { folders: [], projectFolder: {}, projectColor: {}, sessionFolder: {}, collapsedProjects: [] }

// Tags change when a stored shape changes, so old values read as the initial.
const config = atom({ plugin: 'session-tree', key: 'config' } as const, EMPTY, { shape: 'config-1' })
const sessions = atom({ plugin: 'session-tree', key: 'sessions' } as const, { rows: [], at: 0 } as Sessions, {
  shape: 'sessions-2',
})
const editing = atom({ plugin: 'session-tree', key: 'editing' } as const, false)
const pending = atom({ plugin: 'session-tree', key: 'pending' } as const, null as Pending, { shape: 'pending-2' })
const filter = atom({ plugin: 'session-tree', key: 'filter' } as const, 'all' as Filter)
const search = atom({ plugin: 'session-tree', key: 'search' } as const, '')
const expanded = atom({ plugin: 'session-tree', key: 'expanded' } as const, [] as string[])
const sysLang = atom({ plugin: 'session-tree', key: 'sysLang' } as const, 'zh' as Lang)
const self = atom({ plugin: 'session-tree', key: 'self' } as const, '')

// ---- projects and dates -----------------------------------------------------

const SCRATCH = '~scratch'
/** Worktree sessions belong to the repository they were cut from; scratch chats to one bucket. */
const projectKey = (cwd: string) =>
  cwd.includes('/scratch-workspaces/')
    ? SCRATCH
    : cwd.replace(/\/\.claude\/worktrees\/[^/]+.*$/, '').replace(/\/+$/, '')
const baseName = (key: string, lang: Lang) => (key === SCRATCH ? STRINGS[lang].scratch : (key.split('/').filter(Boolean).pop() ?? key))

const pad = (n: number) => String(n).padStart(2, '0')
/** 14:32 today, 昨天 14:32, 11-25 this year, 2025-11-25 before. */
const when = (ms: number, now: number, lang: Lang) => {
  if (!ms) return ''
  const d = new Date(ms)
  const today = new Date(now)
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (ms >= startOfToday) return hm
  if (ms >= startOfToday - 86400000) return `${STRINGS[lang].yesterday} ${hm}`
  const md = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return d.getFullYear() === today.getFullYear() ? md : `${d.getFullYear()}-${md}`
}

// ---- reading Claude's local session index ------------------------------------

/**
 * The Desktop app keeps one JSON file per Code session under
 * claude-code-sessions/<account>/<organization>/. CCSwift keeps every
 * account's folder the same, so the folder written most recently is the one
 * the open account uses. These files are the app's own, not a published
 * format: a field that goes missing makes a row fall back, never the pane fail.
 */
type IndexFile = {
  sessionId?: string
  cliSessionId?: string
  title?: string
  cwd?: string
  isArchived?: boolean
  lastActivityAt?: number
  lastFocusedAt?: number
  lastTurnEdgeAt?: number
  latestUserFrameAt?: number
  completedTurns?: number
}

/** path -> the file's mtime and its row (null when archived or unreadable). */
const cache = new Map<string, { mtime: number; row: SessionRow | null }>()

function statusOf(f: IndexFile, now: number): SessionStatus {
  const userAt = f.latestUserFrameAt ?? 0
  const edgeAt = f.lastTurnEdgeAt ?? 0
  const lastAt = f.lastActivityAt ?? 0
  if (userAt > edgeAt && now - lastAt < STALE_RUN_MS) return 'running'
  if ((f.completedTurns ?? 0) > 0 && edgeAt > (f.lastFocusedAt ?? 0)) return 'yours'
  return 'idle'
}

function toRow(f: IndexFile, now: number): SessionRow | null {
  if (!f.sessionId || f.isArchived) return null
  return {
    id: f.sessionId,
    cliId: f.cliSessionId ?? '',
    title: f.title || '',
    project: projectKey(f.cwd ?? '?'),
    status: statusOf(f, now),
    lastActivityAt: f.lastActivityAt ?? 0,
    link: `claude://claude.ai/epitaxy/${f.sessionId}`,
  }
}

async function indexFolder($: EngineInterface) {
  const home = await $.env.get('HOME')
  const root = `${home}/Library/Application Support/Claude/claude-code-sessions`
  let best: { path: string; mtime: number } | undefined
  for (const account of await $.fs.list(root)) {
    if (account.kind !== 'dir') continue
    for (const org of await $.fs.list(`${root}/${account.name}`)) {
      if (org.kind !== 'dir') continue
      const path = `${root}/${account.name}/${org.name}`
      if (!best || org.mtimeMs > best.mtime) best = { path, mtime: org.mtimeMs }
    }
  }
  return best?.path
}

async function fetchSessions($: EngineInterface) {
  const at = await $.clock.now()
  try {
    const dir = await indexFolder($)
    if (!dir) throw new Error('NO_INDEX')
    const files = (await $.fs.list(dir)).filter(f => f.kind === 'file' && /^local_.*\.json$/.test(f.name))
    const seen = new Set<string>()
    for (const file of files) {
      const path = `${dir}/${file.name}`
      seen.add(path)
      const hit = cache.get(path)
      // Status also depends on the clock (stale runs), so recent files are read again on each refresh.
      if (hit && hit.mtime === file.mtimeMs && at - file.mtimeMs > STALE_RUN_MS) continue
      try {
        const parsed = JSON.parse(String(await $.fs.read(path))) as IndexFile
        cache.set(path, { mtime: file.mtimeMs, row: toRow(parsed, at) })
      } catch {
        // A file caught mid-write is read again next poll.
      }
    }
    for (const path of cache.keys()) if (!seen.has(path)) cache.delete(path)
    const rows = [...cache.values()].flatMap(v => (v.row ? [v.row] : []))
    await update($, sessions, () => ({ rows, at, source: dir }))
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)
    await update($, sessions, prev => ({ ...prev, error, at }))
  }
}

// ---- config (shared by every session and account, in ~/.claude) --------------

async function loadStored($: EngineInterface) {
  const stored = (await $.store.get(STORE_KEY)) as Partial<TreeConfig> | undefined
  return stored && Array.isArray(stored.folders) ? { ...EMPTY, ...stored } : undefined
}

/**
 * Applies a change to the newest stored config, not this pane's copy: another
 * session may have saved since this one last polled.
 */
async function saveConfig($: EngineInterface, change: (c: TreeConfig) => TreeConfig) {
  const latest = (await loadStored($)) ?? (await read($, config))
  const next = change(latest)
  await $.store.set(STORE_KEY, next)
  await update($, config, () => next)
}

async function refreshConfig($: EngineInterface) {
  const latest = await loadStored($)
  if (latest) await update($, config, () => latest)
}

const LAYOUT: readonly { name: string; color: string }[] = [
  { name: 'Work', color: '#3b82f6' },
  { name: 'Research', color: '#a855f7' },
  { name: 'Dev', color: '#22c55e' },
  { name: 'Other', color: '#9ca3af' },
]

/** Once: Work / Research / Dev / Other on top; folders that were there go under Work. */
async function ensureLayout($: EngineInterface) {
  if ((await read($, config)).layout === 2) return
  const now = await $.clock.now()
  await saveConfig($, x => {
    let folders = [...x.folders]
    LAYOUT.forEach((want, i) => {
      const have = folders.find(f => f.name.toLowerCase() === want.name.toLowerCase())
      if (have) folders = folders.map(f => (f.id === have.id ? { ...f, color: want.color, parentId: undefined } : f))
      else folders.push({ id: `f-${now}-${i}`, name: want.name, color: want.color, collapsed: false })
    })
    const work = folders.find(f => f.name === 'Work')
    const tops = new Set(LAYOUT.map(l => l.name))
    folders = folders.map(f => (!tops.has(f.name) && !f.parentId && work ? { ...f, parentId: work.id } : f))
    const rank = (f: Folder) => (tops.has(f.name) && !f.parentId ? LAYOUT.findIndex(l => l.name === f.name) : 99)
    folders.sort((a, b) => rank(a) - rank(b))
    return { ...x, folders, layout: 2 }
  })
}

/** Removes a folder: its children move up a level, its projects and sessions to 未分组. */
function withoutFolder(x: TreeConfig, id: string): TreeConfig {
  const gone = x.folders.find(f => f.id === id)
  return {
    ...x,
    folders: x.folders.filter(f => f.id !== id).map(f => (f.parentId === id ? { ...f, parentId: gone?.parentId } : f)),
    projectFolder: Object.fromEntries(Object.entries(x.projectFolder).filter(([, v]) => v !== id)),
    sessionFolder: Object.fromEntries(Object.entries(x.sessionFolder).filter(([, v]) => v !== id)),
  }
}

/** Moves a folder one place up among its siblings. */
function folderUp(x: TreeConfig, id: string): TreeConfig {
  const me = x.folders.find(f => f.id === id)
  if (!me) return x
  const siblings = x.folders.filter(f => f.parentId === me.parentId)
  const before = siblings[siblings.findIndex(f => f.id === id) - 1]
  if (!before) return x
  const folders = x.folders.filter(f => f.id !== id)
  folders.splice(folders.findIndex(f => f.id === before.id), 0, me)
  return { ...x, folders }
}

/** Files a project, dropping per-session filings of its sessions. */
function fileProject(x: TreeConfig, key: string, folderId: string, sessionIds: readonly string[]): TreeConfig {
  const projectFolder = { ...x.projectFolder }
  if (folderId === NONE) delete projectFolder[key]
  else projectFolder[key] = folderId
  const ids = new Set(sessionIds)
  const sessionFolder = Object.fromEntries(Object.entries(x.sessionFolder).filter(([id]) => !ids.has(id)))
  return { ...x, projectFolder, sessionFolder }
}

function setColor(x: TreeConfig, target: 'folder' | 'project', id: string, hex: string | undefined): TreeConfig {
  if (target === 'folder') return { ...x, folders: x.folders.map(f => (f.id === id && hex ? { ...f, color: hex } : f)) }
  const projectColor = { ...x.projectColor }
  if (hex) projectColor[id] = hex
  else delete projectColor[id]
  return { ...x, projectColor }
}

// ---- the mod ----------------------------------------------------------------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const detected = await systemLang($)
    await update($, sysLang, () => detected)
    await $.command.register({ name: 'tree', description: STRINGS[detected].commandHelp })
    const id = await $.session.id()
    await update($, self, () => id)

    await refreshConfig($)
    await ensureLayout($)
    await fetchSessions($)

    void $.ui.open({ id: PANE, title: STRINGS[(await read($, config)).lang ?? detected].title })
    return started
  })

  // No timer: a timer's callback runs outside the session in the desktop app and never
  // saw new sessions. Re-read when this session finishes a turn, on /tree, and on the
  // pane's Refresh button instead.
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    await refreshConfig($)
    await fetchSessions($)
    return done
  })

  on('command.run', { command: 'tree' }, async $ => {
    await refreshConfig($)
    await fetchSessions($)
    const lang = (await read($, config)).lang ?? (await read($, sysLang))
    await $.ui.open({ id: PANE, title: STRINGS[lang].title })
    return { text: STRINGS[lang].opened }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const c = await read($, config)
    const s = await read($, sessions)
    const isEditing = await read($, editing)
    const asking = await read($, pending)
    const show = await read($, filter)
    const query = (await read($, search)).trim().toLowerCase()
    const open = new Set(await read($, expanded))
    const mine = await read($, self)
    const now = s.at || Date.now()
    const lang: Lang = c.lang ?? (await read($, sysLang))
    const L = STRINGS[lang]
    const nameOf = (key: string) => baseName(key, lang)

    // ---- what is in which folder ----
    const known = (id: string | undefined) => (id && c.folders.some(f => f.id === id) ? id : undefined)
    const projectFolderOf = (key: string) => known(c.projectFolder[key]) ?? NONE
    const sessionFolderOf = (row: SessionRow) => known(c.sessionFolder[row.id]) ?? projectFolderOf(row.project)
    const childrenOf = (id: string | undefined) => c.folders.filter(f => f.parentId === id)
    const folderById = (id: string) => c.folders.find(f => f.id === id)
    const pathOf = (id: string) => {
      const f = folderById(id)
      const parent = f?.parentId ? folderById(f.parentId) : undefined
      return f ? (parent ? `${parent.name} / ${f.name}` : f.name) : L.unfiled
    }

    const isFiltering = show !== 'all' || query !== ''
    const matches = (row: SessionRow) =>
      (show === 'all' || row.status === show) &&
      (!query || row.title.toLowerCase().includes(query) || nameOf(row.project).toLowerCase().includes(query))
    const visible = s.rows.filter(matches)

    const projectsIn = (folderId: string) => {
      const byProject = new Map<string, SessionRow[]>()
      for (const row of visible) {
        if (sessionFolderOf(row) !== folderId) continue
        byProject.set(row.project, [...(byProject.get(row.project) ?? []), row])
      }
      for (const list of byProject.values()) list.sort((x, y) => y.lastActivityAt - x.lastActivityAt)
      return [...byProject.entries()].sort((x, y) => (y[1][0]?.lastActivityAt ?? 0) - (x[1][0]?.lastActivityAt ?? 0))
    }
    const tally = (folderId: string): { projects: number; running: number; yours: number } => {
      const own = projectsIn(folderId)
      const rows = own.flatMap(([, r]) => r)
      const kids = childrenOf(folderId).map(f => tally(f.id))
      return {
        projects: own.length + kids.reduce((n, k) => n + k.projects, 0),
        running: rows.filter(r => r.status === 'running').length + kids.reduce((n, k) => n + k.running, 0),
        yours: rows.filter(r => r.status === 'yours').length + kids.reduce((n, k) => n + k.yours, 0),
      }
    }

    // ---- actions ----
    const ask = (next: Pending) => update($, pending, () => next)
    const submitName = async (value: string) => {
      const name = value.trim()
      const target = asking
      await ask(null)
      if (!name || !target || (target.kind !== 'top' && target.kind !== 'child' && target.kind !== 'rename')) return
      const id = `f-${await $.clock.now()}`
      await saveConfig($, x => {
        if (target.kind === 'rename') return { ...x, folders: x.folders.map(f => (f.id === target.folderId ? { ...f, name } : f)) }
        const parent = target.kind === 'child' ? x.folders.find(f => f.id === target.folderId) : undefined
        const color = parent?.color ?? swatchAt(x.folders.length)
        return { ...x, folders: [...x.folders, { id, name, color, collapsed: false, parentId: parent?.id }] }
      })
    }
    const toggleFolder = (id: string) =>
      saveConfig($, x => ({ ...x, folders: x.folders.map(f => (f.id === id ? { ...f, collapsed: !f.collapsed } : f)) }))
    const toggleProject = (key: string) =>
      saveConfig($, x => ({
        ...x,
        collapsedProjects: x.collapsedProjects.includes(key)
          ? x.collapsedProjects.filter(k => k !== key)
          : [...x.collapsedProjects, key],
      }))
    const toggleMore = (key: string) =>
      update($, expanded, list => (list.includes(key) ? list.filter(k => k !== key) : [...list, key]))
    const openSession = (row: SessionRow) => $.process.run(['open', row.link])

    // ---- pieces ----
    const chip = (key: Filter, label: string, count: number, color?: string) => (
      <Button plain key={`flt:${key}`} label={`${label} ${count}`} onPress={() => update($, filter, v => (v === key && key !== 'all' ? 'all' : key))}>
        {color ? <Text color={color}>● </Text> : ''}
        <Text weight={show === key ? 'bold' : 'regular'} underline={show === key}>
          {label} {count}
        </Text>
      </Button>
    )

    const nameField = (key: string, placeholder: string, value?: string) => (
      <Input key={key} autoFocus placeholder={placeholder} value={value} submitLabel={L.ok} onSubmit={v => void submitName(v)} />
    )

    const colorPicker = (target: 'folder' | 'project', id: string, current: string, canInherit: boolean) => (
      <Box key={`pick:${target}:${id}`} flexDirection="column" gap={1} paddingLeft={2} paddingY={1}>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {SWATCHES.map(sw => (
            <Button
              plain
              key={`sw:${target}:${id}:${sw.hex}`}
              label={lang === 'zh' ? sw.name : sw.en}
              onPress={() => saveConfig($, x => setColor(x, target, id, sw.hex)).then(() => ask(null))}
            >
              <Text color={sw.hex}>{sw.hex === current ? '◉' : '●'}</Text>
            </Button>
          ))}
        </Box>
        <Box flexDirection="row" gap={2} alignItems="center">
          <Input
            key={`hex:${target}:${id}`}
            placeholder={L.customHex}
            submitLabel={L.useColor}
            onSubmit={v => {
              const hex = v.trim()
              if (isHex(hex)) void saveConfig($, x => setColor(x, target, id, hex)).then(() => ask(null))
            }}
          />
          {canInherit && (
            <Button plain key={`inh:${id}`} label={L.followFolder} onPress={() => saveConfig($, x => setColor(x, 'project', id, undefined)).then(() => ask(null))} />
          )}
          <Button plain key={`pc:${target}:${id}`} label={L.cancel} onPress={() => ask(null)} />
        </Box>
      </Box>
    )

    const movePicker = (key: string, rows: readonly SessionRow[]) => {
      const targets: Folder[] = [
        ...childrenOf(undefined).flatMap(t => [t, ...childrenOf(t.id)]),
        { id: NONE, name: L.unfiled, color: '#9ca3af', collapsed: false },
      ]
      return (
        <Box key={`mv:${key}`} flexDirection="row" flexWrap="wrap" gap={1} paddingLeft={2} paddingY={1}>
          <Text dimColor>{L.putIn}</Text>
          {targets.map(f => (
            <Button
              plain
              key={`mvt:${key}:${f.id}`}
              label={pathOf(f.id)}
              onPress={() => saveConfig($, x => fileProject(x, key, f.id, rows.map(r => r.id))).then(() => ask(null))}
            >
              <Text color={f.color}>■ </Text>
              <Text weight={projectFolderOf(key) === f.id ? 'bold' : 'regular'}>{pathOf(f.id)}</Text>
            </Button>
          ))}
          <Button plain key={`mvc:${key}`} label={L.cancel} onPress={() => ask(null)} />
        </Box>
      )
    }

    const sessionRow = (row: SessionRow) => {
      const st = STATUS[row.status]
      const isMine = mine !== '' && row.cliId === mine
      return (
        <Box key={`s:${row.id}`} flexDirection="row" gap={1} paddingLeft={3} alignItems="center" justifyContent="space-between">
          <Box flexDirection="row" gap={1} alignItems="center" flexShrink={1}>
            <Text color={st.color}>{st.mark}</Text>
            <Button plain key={`sb:${row.id}`} label={row.title || L.untitled} onPress={() => openSession(row)}>
              <Text weight={row.status === 'yours' ? 'semibold' : 'regular'}>{row.title || L.untitled}</Text>
              {isMine ? <Text dimColor>{L.current}</Text> : ''}
            </Button>
          </Box>
          <Text dimColor size="caption" tabular>
            {row.status === 'running' ? L.running : when(row.lastActivityAt, now, lang)}
          </Text>
        </Box>
      )
    }

    const projectBlock = (folder: Folder, key: string, rows: SessionRow[]) => {
      const color = c.projectColor[key] ?? folder.color
      const closed = !isFiltering && c.collapsedProjects.includes(key)
      const showAll = isFiltering || open.has(key)
      const shown = showAll ? rows : rows.slice(0, SHOWN_SESSIONS)
      const waiting = rows.filter(r => r.status === 'yours').length
      const running = rows.filter(r => r.status === 'running').length
      return (
        <Box key={`p:${folder.id}:${key}`} flexDirection="column" paddingLeft={1}>
          <Box flexDirection="row" gap={1} alignItems="center" justifyContent="space-between">
            <Button plain key={`pb:${folder.id}:${key}`} label={nameOf(key)} onPress={() => toggleProject(key)}>
              <Text color={color}>{closed ? '▸ ' : '▾ '}▌</Text>
              <Text weight="medium"> {nameOf(key)}</Text>
              <Text dimColor> {rows.length}</Text>
              {running > 0 ? <Text color={STATUS.running.color}> ●{running}</Text> : ''}
              {waiting > 0 ? <Text color={STATUS.yours.color}> ●{waiting}</Text> : ''}
            </Button>
            {isEditing && (
              <Box flexDirection="row" gap={1}>
                <Button plain key={`pcol:${key}`} label={L.color} onPress={() => ask({ kind: 'color', target: 'project', id: key })}>
                  <Text color={color}>● </Text>
                  <Text>{L.color}</Text>
                </Button>
                <Button plain key={`pmv:${key}`} label={L.moveTo} onPress={() => ask({ kind: 'move', project: key })} />
              </Box>
            )}
          </Box>
          {asking?.kind === 'color' && asking.target === 'project' && asking.id === key && colorPicker('project', key, color, true)}
          {asking?.kind === 'move' && asking.project === key && movePicker(key, rows)}
          {!closed && shown.map(sessionRow)}
          {!closed && rows.length > SHOWN_SESSIONS && !isFiltering && (
            <Box paddingLeft={4}>
              <Button plain key={`more:${key}`} label={showAll ? L.collapse : L.showMore(rows.length - SHOWN_SESSIONS)} onPress={() => toggleMore(key)} />
            </Box>
          )}
        </Box>
      )
    }

    const folderBox = (folder: Folder, isChild: boolean): RenderChildren => {
      const n = tally(folder.id)
      if (isFiltering && n.projects === 0) return null
      const kids = childrenOf(folder.id)
      const closed = !isFiltering && folder.collapsed
      const isUnfiled = folder.id === NONE
      return (
        <Box
          key={`f:${folder.id}`}
          flexDirection="column"
          borderStyle={isChild ? undefined : 'round'}
          borderColor={folder.color}
          paddingX={1}
          paddingY={isChild ? 0 : 1}
          gap={isChild ? 0 : 1}
        >
          <Box flexDirection="row" gap={1} alignItems="center" justifyContent="space-between">
            <Button plain key={`fb:${folder.id}`} label={folder.name} onPress={() => (isUnfiled ? undefined : toggleFolder(folder.id))}>
              <Text color={folder.color} weight="bold">
                {closed ? '▸ ' : '▾ '}
                {isChild ? '◆ ' : '■ '}
              </Text>
              <Text weight="bold">{folder.name}</Text>
              <Text dimColor>{L.projects(n.projects)}</Text>
              {n.running > 0 ? <Text color={STATUS.running.color}> ●{n.running}</Text> : ''}
              {n.yours > 0 ? <Text color={STATUS.yours.color}> ●{n.yours}</Text> : ''}
            </Button>
            {isEditing && !isUnfiled && (
              <Box flexDirection="row" gap={1}>
                <Button plain key={`fcol:${folder.id}`} label={L.color} onPress={() => ask({ kind: 'color', target: 'folder', id: folder.id })}>
                  <Text color={folder.color}>● </Text>
                  <Text>{L.color}</Text>
                </Button>
                <Button plain key={`fup:${folder.id}`} label={L.up} onPress={() => saveConfig($, x => folderUp(x, folder.id))} />
                <Button plain key={`fre:${folder.id}`} label={L.rename} onPress={() => ask({ kind: 'rename', folderId: folder.id })} />
                {!isChild && <Button plain key={`fch:${folder.id}`} label={L.addChild} onPress={() => ask({ kind: 'child', folderId: folder.id })} />}
                <Button plain key={`fdel:${folder.id}`} label={L.remove} onPress={() => saveConfig($, x => withoutFolder(x, folder.id))} />
              </Box>
            )}
          </Box>
          {isUnfiled && !isFiltering && (
            <Text dimColor size="caption">
              {L.unfiledHint}
            </Text>
          )}
          {asking?.kind === 'color' && asking.target === 'folder' && asking.id === folder.id && colorPicker('folder', folder.id, folder.color, false)}
          {asking?.kind === 'rename' && asking.folderId === folder.id && nameField(`in:${folder.id}`, L.newName, folder.name)}
          {asking?.kind === 'child' && asking.folderId === folder.id && nameField(`in:${folder.id}`, L.newChild(folder.name))}
          {!closed && kids.map(k => folderBox(k, true))}
          {!closed && projectsIn(folder.id).map(([key, rows]) => projectBlock(folder, key, rows))}
          {!isFiltering && !closed && n.projects === 0 && kids.length === 0 && (
            <Text dimColor size="caption">{L.empty}</Text>
          )}
        </Box>
      )
    }

    const counts = {
      all: s.rows.length,
      running: s.rows.filter(r => r.status === 'running').length,
      yours: s.rows.filter(r => r.status === 'yours').length,
    }
    const unfiled: Folder = { id: NONE, name: L.unfiled, color: '#9ca3af', collapsed: false }

    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" justifyContent="space-between" alignItems="center">
          <Box flexDirection="row" gap={2}>
            {chip('all', L.all, counts.all)}
            {chip('running', L.running, counts.running, STATUS.running.color)}
            {chip('yours', L.yours, counts.yours, STATUS.yours.color)}
          </Box>
          <Box flexDirection="row" gap={2}>
            {isEditing && <Button plain key="addtop" label={L.addTop} onPress={() => ask({ kind: 'top' })} />}
            <Button
              plain
              key="refresh"
              label={L.refresh}
              onPress={() => refreshConfig($).then(() => fetchSessions($))}
            />
            <Button
              plain
              key="lang"
              label={L.switchLabel}
              onPress={() => saveConfig($, x => ({ ...x, lang: lang === 'zh' ? 'en' : 'zh' }))}
            >
              <Text dimColor>{L.switchTo}</Text>
            </Button>
            <Button
              key="edit"
              label={isEditing ? L.done : L.edit}
              variant={isEditing ? 'primary' : 'secondary'}
              onPress={() => update($, editing, v => !v).then(() => ask(null))}
            />
          </Box>
        </Box>
        <Input
          key="search"
          placeholder={L.search}
          submitLabel={L.searchGo}
          onInput={v => void update($, search, () => v)}
          onSubmit={v => void update($, search, () => v)}
        />
        <Text dimColor size="caption">
          <Text color={STATUS.running.color}>●</Text>{L.legendRun}<Text color={STATUS.yours.color}>●</Text>{L.legendYours}{L.legendIdle}
        </Text>
        {asking?.kind === 'top' && nameField('in:top', L.newTop)}
        {s.error ? <Text color="error">{L.readFailed}{s.error === 'NO_INDEX' ? L.noIndex : s.error}</Text> : ''}
        {childrenOf(undefined).map(f => folderBox(f, false))}
        {projectsIn(NONE).length > 0 && folderBox(unfiled, false)}
        {isFiltering && visible.length === 0 && <Text dimColor>{L.noMatch}</Text>}
      </Box>
    )
  })
}
