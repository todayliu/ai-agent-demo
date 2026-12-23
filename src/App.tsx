import { useState } from 'react'
import AgentChat, { type Message } from './AgentChat'
import './App.css'

interface Session {
  id: string
  messages: Message[]
}

function getSessionTitle(messages: Message[]): string {
  const firstUser = messages.find((m) => m.role === 'user')
  if (!firstUser) return '新对话'
  const text = firstUser.content.trim()
  return text.length > 12 ? text.slice(0, 12) + '…' : text
}

function App() {
  const [collapsed, setCollapsed] = useState(false)
  const [sessions, setSessions] = useState<Session[]>([
    { id: 'default', messages: [] },
  ])
  const [currentSessionId, setCurrentSessionId] = useState('default')

  const currentSession = sessions.find((s) => s.id === currentSessionId)!

  const updateMessages = (updater: (prev: Message[]) => Message[]) => {
    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSessionId ? { ...s, messages: updater(s.messages) } : s,
      ),
    )
  }

  const createSession = () => {
    const id = Date.now().toString()
    setSessions((prev) => [
      { id, messages: [] },
      ...prev,
    ])
    setCurrentSessionId(id)
  }

  const deleteSession = (id: string) => {
    const next = sessions.filter((s) => s.id !== id)

    if (next.length === 0) {
      // 删除的是最后一个会话，重置回默认会话
      setSessions([
        { id: 'default', messages: [] },
      ])
      setCurrentSessionId('default')
      return
    }

    setSessions(next)
    if (id === currentSessionId) {
      setCurrentSessionId(next[0].id)
    }
  }

  return (
    <div className="app-wrapper">
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <button
          className="hamburger"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label="切换菜单"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        {!collapsed && (
          <button className="new-chat-btn" onClick={createSession}>
            + 新建对话
          </button>
        )}

        <div className="history-title">{!collapsed && '历史记录'}</div>

        <nav className="history-list">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`history-item ${session.id === currentSessionId ? 'active' : ''}`}
              onClick={() => setCurrentSessionId(session.id)}
              title={collapsed ? getSessionTitle(session.messages) : undefined}
            >
              <span className="history-icon">▤</span>
              {!collapsed && (
                <>
                  <span className="history-label">{getSessionTitle(session.messages)}</span>
                  <button
                    className="history-delete"
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteSession(session.id)
                    }}
                    aria-label="删除对话"
                  >
                    ×
                  </button>
                </>
              )}
            </div>
          ))}
        </nav>
      </aside>

      <div className="main-area">
        <main>
          <AgentChat
            key={currentSessionId}
            messages={currentSession.messages}
            onMessagesChange={updateMessages}
          />
        </main>
      </div>
    </div>
  )
}

export default App
