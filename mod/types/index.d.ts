/** A folder; one with a parentId sits inside that top-level folder (two levels at most). */
export type Folder = { id: string; name: string; color: string; collapsed: boolean; parentId?: string }

export type TreeConfig = {
  folders: Folder[]
  /** project key (normalized cwd) -> folder id */
  projectFolder: Record<string, string>
  /** project key -> colour; absent, the project wears its folder's colour */
  projectColor: Record<string, string>
  /** session id -> folder id; wins over projectFolder (scratch chats, one-offs) */
  sessionFolder: Record<string, string>
  /** project keys the person collapsed */
  collapsedProjects: string[]
  /** The pane's language the person picked; absent, the system's */
  lang?: 'zh' | 'en'
  /** 2 once the top-level Work / Research / Dev / Other layout was laid */
  layout?: number
}

/**
 * running: a turn is under way. yours: the last turn ended and the session has
 * not been opened since (it waits on the person). idle: seen, nothing pending.
 */
export type SessionStatus = 'running' | 'yours' | 'idle'

export type SessionRow = {
  id: string
  /** The CLI transcript id, what $.session.id() answers in that session. */
  cliId: string
  title: string
  project: string
  status: SessionStatus
  lastActivityAt: number
  link: string
}

export type Sessions = { rows: SessionRow[]; error?: string; at: number; source?: string }

/** What the pane is asking the person for, if anything. */
export type Pending =
  | { kind: 'top' }
  | { kind: 'child' | 'rename'; folderId: string }
  | { kind: 'color'; target: 'folder' | 'project'; id: string }
  | { kind: 'move'; project: string }
  | null

export type Filter = 'all' | 'running' | 'yours'
export type Lang = 'zh' | 'en'

declare module 'claude-code' {
  interface PluginState {
    'session-tree': {
      config: Shaped<TreeConfig>
      sessions: Shaped<Sessions>
      editing: boolean
      pending: Shaped<Pending>
      filter: Filter
      search: string
      expanded: string[]
      self: string
      sysLang: 'zh' | 'en'
    }
  }
}
