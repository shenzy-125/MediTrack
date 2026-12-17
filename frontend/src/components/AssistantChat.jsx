import { useState } from 'react'
import '../styles/AssistantChat.css'

const roleNames = { admin: 'Admin', customer: 'Customer', pharmacy_owner: 'Pharmacy owner' }
const prompts = {
  admin: ['Summarize what needs attention', 'How does pharmacy verification work?'],
  customer: ['How do I find a medicine near me?', 'What does the inventory update time mean?'],
  pharmacy_owner: ['How do I update my stock?', 'What requests need my attention?'],
}

function currentRole() {
  try { return JSON.parse(localStorage.getItem('meditrak_user') || 'null')?.role } catch { return null }
}

export default function AssistantChat({ embedded = false }) {
  const role = currentRole()
  const [open, setOpen] = useState(embedded)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function send(text = draft) {
    const content = text.trim()
    if (!content || busy) return
    const next = [...messages, { role: 'user', content }]
    const history = next.slice(-12)
    while (history[0]?.role === 'assistant') history.shift()
    setMessages(next)
    setDraft('')
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('meditrak_token')}` },
        body: JSON.stringify({ messages: history }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || `Assistant request failed (HTTP ${response.status}).`)
      setMessages([...next, { role: 'assistant', content: data.answer }])
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  if (!roleNames[role] || !localStorage.getItem('meditrak_token')) return null

  return (
    <div className={`assistant-chat-root ${embedded ? 'is-embedded' : ''}`}>
      {!embedded && <button className="assistant-launcher" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? 'Close MediTrack Assistant' : 'Open MediTrack Assistant'}>
        <span aria-hidden="true">✦</span>{open && <span className="assistant-launcher-label">Assistant</span>}
      </button>}
      {open && <section className="assistant-chat" aria-label="MediTrack AI Assistant">
        <header className="assistant-chat-header"><span className="assistant-chat-icon">✦</span><div><strong>MediTrack Assistant</strong><small>{roleNames[role]} workspace · AI powered</small></div><button onClick={() => { setMessages([]); setError('') }} title="Clear conversation" aria-label="Clear conversation">↺</button>{!embedded && <button onClick={() => setOpen(false)} aria-label="Close assistant">×</button>}</header>
        <div className="assistant-chat-messages" aria-live="polite">
          {!messages.length && <div className="assistant-chat-welcome"><strong>Hi, I’m here to help.</strong><p>I can answer questions about MediTrack and the information available to your account.</p><div className="assistant-suggestions">{(prompts[role] || prompts.customer).map((prompt) => <button key={prompt} onClick={() => send(prompt)} disabled={busy}>{prompt}</button>)}</div></div>}
          {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`assistant-message ${message.role}`}><span>{message.role === 'user' ? 'You' : 'MediTrack AI'}</span><p>{message.content}</p></div>)}
          {busy && <div className="assistant-typing" role="status">MediTrack AI is thinking…</div>}
          {error && <div className="assistant-chat-error" role="alert">{error}</div>}
        </div>
        <form className="assistant-chat-form" onSubmit={(event) => { event.preventDefault(); send() }}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about MediTrack…" aria-label="Message the assistant" maxLength={2000} rows={2} disabled={busy} /><button type="submit" disabled={busy || !draft.trim()} aria-label="Send message">↑</button><small>AI can make mistakes. For medical advice, ask a licensed clinician or pharmacist.</small></form>
      </section>}
    </div>
  )
}
