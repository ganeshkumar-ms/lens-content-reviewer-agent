import { ACCEPT_ATTR, guardSingleFile, guardFileList } from './utils/filePolicy.js'
import { useState, useEffect, useRef } from 'react'
import LensSidebar from './components/LensSidebar.jsx'
import LensResultCard from './components/LensResultCard.jsx'
import DocumentViewer from './components/DocumentViewer.jsx'
import { reviewContent, toViewerDoc } from './services/api.js'

const STORAGE_KEY = 'lens_audits_v1'

const GENERIC_GREETINGS = new Set([
  'hi', 'hello', 'hey', 'ji', 'hlo', 'yo', 'sup', 'namaste', 'hola', 'greetings',
  'good morning', 'good afternoon', 'good evening', 'how are you', 'how are u',
  'how r u', 'hows it going', 'whats up', 'ok', 'okay', 'thanks', 'thank you'
])

function isModifyAffirmative(text) {
  if (!text) return false
  const clean = text.trim().toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim()
  const exact = new Set([
    'yes', 'y', 'yeah', 'yep', 'sure', 'ok', 'okay', 'please', 'please do',
    'yes please', 'yes modify', 'modify', 'modify doc', 'modify document',
    'fix', 'fix it', 'fix doc', 'fix document', 'create fixed doc',
    'create fixed document', 'generate fixed doc', 'generate fixed document',
    'apply fixes', 'apply all fixes', 'download fixed doc', 'yes create the fixed doc'
  ])
  if (exact.has(clean)) return true
  if (clean.split(' ').length <= 7 && /\b(yes|modify|fix|remediate|generate|download)\b/.test(clean)) {
    return true
  }
  return false
}

function isGreeting(text) {
  if (!text) return true
  const clean = text.trim().toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ')
  if (clean.length <= 2) return true
  if (GENERIC_GREETINGS.has(clean)) return true
  return /^(?:hi+|h[ea]y+|h[ea]llo+|hlo|hola|greetings?|yo+|sup|namaste)(?:\s+(?:there|lens|agent|bot|all|team|friend|buddy))?$/.test(clean) ||
         /^(?:(?:hi+|h[ea]y+|h[ea]llo+|hlo)\s+)?(?:how|hw)\s+(?:r|are|re)\s+(?:u|you|yu)(?:\s+doing)?$/.test(clean) ||
         /^(?:hru|whats?\s+up|hows?\s+it\s+going|hows?\s+u)$/.test(clean)
}

function shorten(str) {
  if (!str) return ''
  return String(str).trim().replace(/[…]+$/g, '').split(/\s+/).slice(0, 4).join(' ')
}


function _stripGreetingPrefix(raw, aiResponse) {
  const _isBlocked = Boolean(
    aiResponse && (
      aiResponse.rejected ||
      aiResponse.rejection_details ||
      aiResponse.guardrail_status === 'BLOCKED' ||
      aiResponse.guardrail_details?.blocked ||
      aiResponse.guardrails?.status === 'BLOCKED' ||
      aiResponse.guardrail_details?.guardrails?.status === 'BLOCKED'
    )
  )
  if (_isBlocked) {
    const g = aiResponse.guardrails || aiResponse.guardrail_details?.guardrails || {}
    const actionTitle = g.action === 'BLOCKED_PROMPT_INJECTION'
      ? 'Prompt Injection'
      : g.action === 'BLOCKED_SENSITIVE_CREDENTIALS'
        ? 'Sensitive Credentials'
        : g.action === 'BLOCKED_UNWANTED_CONTENT'
          ? 'Unsafe Request'
          : ''
    const rawAction = String(
      aiResponse.rejection_details?.title ||
      actionTitle ||
      g.triggered_rule ||
      aiResponse.guardrail_details?.reason ||
      g.action ||
      'Security Policy'
    )
      .replace(/^BLOCKED_/i, '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[_-]+/g, ' ')
      .replace(/^(?:Security(?:\s*&\s*Credential)?|AI Safety)\s+Guardrail\s+Block:\s*/i, '')
      .replace(/[()\[\]:;,.!?/]+/g, ' ')
      .trim()
    const dangling = new Set(['a', 'an', 'the', 'of', 'for', 'with', 'and', 'or', 'in', 'on', 'to', 'by', 'at', 'from', 'as', 'is'])
    const words = rawAction.split(/\s+/).filter(Boolean).slice(0, 3)
    while (words.length > 1 && dangling.has(words[words.length - 1].toLowerCase())) words.pop()
    const cleanT = words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') || 'Request'
    const out = /blocked/i.test(cleanT) ? cleanT : `${cleanT} Blocked`
    return out.split(/\s+/).slice(0, 4).join(' ')
  }
  const full = String(raw || '')
    .replace(/\s*[—–]+\s*$/g, '')
    .replace(/\s+(?:for|to|from)\s+(?:valued\s+customer|customer|client|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*$/i, '')
    .trim()
  if (!full) return ''
  if (full.length > 60000) return 'Payload Too Large'
  if (/(.)\1{9,}/.test(full) || (full.length > 45 && !/\s/.test(full))) return 'Invalid Input'

  const subjMatch = full.match(/(?:^|\n)\s*(?:subject|title|topic|re)\s*:\s*([^\n]{4,60})/i)
  if (subjMatch && subjMatch[1] && !/^(?:dear|hello|hi|hey)\b/i.test(subjMatch[1].trim())) {
    return subjMatch[1]
      .trim()
      .replace(/\s+(?:for|to|from)\s+(?:valued\s+customer|customer|client|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*$/i, '')
      .replace(/[,:;.!?-]+$/, '')
      .split(/\s+/)
      .slice(0, 4)
      .join(' ')
  }

  let cleaned = full.replace(/\s+/g, ' ')
  for (let i = 0; i < 4; i++) {
    const prev = cleaned
    cleaned = cleaned
      .replace(/^(?:dear|hello|hi|hey|good\s+(?:morning|afternoon|evening)|greetings|to\s+whom\s+it\s+may\s+concern)\b[^\n,.!?]*[,:.!?\n]*\s*/i, '')
      .replace(/^(?:(?:we|i)\s+hope\b[^.!?\n]*[.!?\n]*\s*)/i, '')
      .replace(/^(?:i\s+am\s+writing\s+to\s+[^.!?\n]*|please\s+find\s+(?:attached|below)\s+|thank\s+you\s+for\s+[^.!?\n]*[.!?\n]*\s*)/i, '')
      .replace(/^(?:can\s+you|please|kindly|could\s+you|would\s+you|i\s+want\s+to|i\s+need\s+to|help\s+me|make\s+this|make|rewrite|turn)\s+/i, '')
      .replace(/^(?:this|the|my|our|it|in|a|an)\s+/i, '')
      .trim()
    if (cleaned === prev) break
  }

  if (/^(?:dear|hello|hi|hey)\b/i.test(cleaned) || /hope\s+you(?:'re|\s+are)\s+doing\s+well/i.test(cleaned)) return ''

  const stop = new Set(['a', 'an', 'the', 'this', 'that', 'for', 'of', 'with', 'and', 'or', 'in', 'on', 'to', 'as', 'is', 'it', 'by', 'at', 'from'])
  const noParens = cleaned.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ')
  const rawWords = noParens.replace(/[,:;.!?()\[\]]+/g, ' ').trim().split(/\s+/).filter(Boolean)
  const meaningful = rawWords.filter(w => !stop.has(w.toLowerCase()))
  const pick = (meaningful.length >= 2 ? meaningful : rawWords).slice(0, 4)
  while (pick.length > 1 && stop.has(pick[pick.length - 1].toLowerCase())) pick.pop()
  return pick.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

function _extractAiSemanticTitle(aiResponse) {
  if (!aiResponse || typeof aiResponse !== 'object') return ''
  if (
    aiResponse.rejected ||
    aiResponse.rejection_details ||
    aiResponse.guardrail_status === 'BLOCKED' ||
    aiResponse.guardrail_details?.blocked ||
    aiResponse.guardrails?.status === 'BLOCKED' ||
    aiResponse.guardrail_details?.guardrails?.status === 'BLOCKED'
  ) {
    return _stripGreetingPrefix('', aiResponse)
  }
  const titleFields = [
    aiResponse.redesigned_document?.title,
    aiResponse.basic?.title,
    aiResponse.omnichannel_payload?.campaign_name,
    Array.isArray(aiResponse.channels?.email?.subject_lines) ? aiResponse.channels.email.subject_lines[0] : aiResponse.channels?.email?.subject_lines,
    aiResponse.comparison_title,
    aiResponse.review_title,
    aiResponse.statement_title,
    aiResponse.migration_title,
    aiResponse.model_title,
    aiResponse.document_title,
    aiResponse.metadata?.title,
    aiResponse.dublin_core?.title,
    aiResponse.primary_category,
    aiResponse.primary_topic,
    Array.isArray(aiResponse.taxonomy) ? aiResponse.taxonomy[0]?.name : '',
    aiResponse.title,
  ]
  const prosePattern = /^(?:(?:the|this)\s+(?:document|file|text|notice|statement|message|content|draft|report)\s+(?:contains|has|shows|includes|lacks|is|presents|exhibits|reveals|requires)|there\s+are|several|multiple|overall|the\s+provided)/i
  for (const raw of titleFields) {
    if (typeof raw !== 'string' || !raw.trim()) continue
    const firstClause = raw.split(/[.!?\n—–]/)[0].trim()
    if (prosePattern.test(firstClause) || firstClause.split(/\s+/).length > 9) continue
    const clean = _stripGreetingPrefix(firstClause)
    if (clean && !prosePattern.test(clean) && clean.split(/\s+/).length >= 2) {
      return clean.split(/\s+/).slice(0, 4).join(' ')
    }
  }
  return ''
}


function cleanTitle(str) {
  if (!str) return ''
  const cleaned = _stripGreetingPrefix(str)
  if (!cleaned) return ''
  return cleaned.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

function deriveSmartTitle(userText, fileName, aiResponse) {
  const _aiTitle = _extractAiSemanticTitle(aiResponse)
  if (_aiTitle) return _aiTitle

  if (aiResponse && (aiResponse.rejected || aiResponse.rejection_details || aiResponse.guardrail_status === 'BLOCKED' || aiResponse.guardrail_details?.blocked || aiResponse.guardrails?.status === 'BLOCKED')) {
    return _stripGreetingPrefix('', aiResponse)
  }

  // 1. If AI response has a topic or summary
  if (aiResponse && aiResponse.type !== 'chat') {
    const summary = aiResponse.publish_readiness?.summary
    if (summary) {
      const matchQuote = summary.match(/['"]([^'"]+)['"]/i)
      if (matchQuote && matchQuote[1].length > 3 && matchQuote[1].length < 40) {
        return shorten(cleanTitle(matchQuote[1]), 40)
      }
      const matchFor = summary.match(/(?:audit|review|assessment)\s+(?:of|for)\s+([a-zA-Z0-9\s_-]+?)(?:[.,:;]|\s+reveals|\s+shows|\s+indicates|\s+identified)/i)
      if (matchFor && matchFor[1].trim().length > 3 && matchFor[1].trim().length < 40) {
        return shorten(cleanTitle(matchFor[1]), 40)
      }
    }
  }

  // 2. If user supplied text prompt, strip filler prefixes
  if (userText && !isGreeting(userText)) {
    let clean = userText.trim().replace(/\s+/g, ' ')
    clean = clean.replace(/^(?:can you|please|kindly|could you|would you|i want to|i need to|help me|can u|plz)\s+/i, '')
    clean = clean.replace(/^(?:audit|review|check|inspect|analyze|look at|examine|evaluate)\s+(?:this|the|my|our)?\s*/i, '')
    clean = clean.replace(/^(?:document|content|draft|text|copy|file|policy|spec|article)\s+(?:for|on|about|regarding)?\s*/i, '')
    clean = clean.replace(/^[?:!.,-\s]+/, '')
    if (clean.length > 2) {
      const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1)
      return shorten(capitalized, 38)
    }
  }

  return 'New conversation'
}

function formatTimestamp(ts) {
  if (!ts) return 'TODAY'
  const d = new Date(ts)
  if (isNaN(d.getTime())) return String(ts)
  const now = new Date()
  const diffDays = Math.floor((now - d) / 86400000)
  if (diffDays === 0) {
    return `TODAY · ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
  } else if (diffDays === 1) {
    return 'YESTERDAY'
  } else {
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase()
  }
}

function getPreview(messages) {
  if (!messages || messages.length === 0) return 'Previous audit review.'
  const lastAi = [...messages].reverse().find(m => m.role === 'ai')
  if (lastAi?.data?.publish_readiness?.summary) {
    return lastAi.data.publish_readiness.summary.slice(0, 85) + (lastAi.data.publish_readiness.summary.length > 85 ? '...' : '')
  }
  const docMsg = messages.find(m => m.file?.name)
  if (docMsg?.file?.name) {
    return `Attached document: ${docMsg.file.name}`
  }
  const userMsg = messages.find(m => m.role === 'user' && m.content && !isGreeting(m.content))
  if (userMsg?.content) {
    return userMsg.content.slice(0, 85) + (userMsg.content.length > 85 ? '...' : '')
  }
  if (lastAi?.data?.message) {
    return lastAi.data.message.slice(0, 85)
  }
  return 'Audit consultation and consistency review.'
}

export default function App() {
  const [view, setView] = useState('home') // 'home' | 'chat'
  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (!saved) return []
      const list = JSON.parse(saved).filter(s => s.messages && s.messages.length > 0)
      // Upgrade any sessions with generic/uncleaned titles if not locked
      return list.map(s => {
        let t = s.title || 'New conversation'
        const _hasValidSavedTitle = s.title && !/^(?:new conversation|untitled|dear\b|hello\b|hi\b|hey\b|\d+[_-])/i.test(String(s.title).trim())
        if (!s.titleLocked && !_hasValidSavedTitle) {
          const firstUser = (s.messages || []).find(m => m.role === 'user')
          const firstAi = (s.messages || []).find(m => m.role === 'ai')
          const st = deriveSmartTitle(firstUser?.content, firstUser?.file?.name, firstAi?.data)
          if (st && st !== 'New conversation') {
            t = st
          } else if (isGreeting(t)) {
            t = 'New conversation'
          }
        }
        return { ...s, title: t }
      })
    } catch {
      return []
    }
  })

  const [currentSessionId, setCurrentSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [title, setTitle] = useState('New conversation')
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [inputVal, setInputVal] = useState('')
  const [copiedMsgId, setCopiedMsgId] = useState(null)
  const [editingMsgId, setEditingMsgId] = useState(null)
  const [editingText, setEditingText] = useState('')
  const [editingSize, setEditingSize] = useState(null)

  function handleCopyUserText(msgId, text) {
    const clean = String(text || '').trim()
    if (!clean) return
    navigator.clipboard?.writeText(clean).catch(() => {})
    setCopiedMsgId(msgId)
    setTimeout(() => setCopiedMsgId(prev => (prev === msgId ? null : prev)), 1500)
  }

  function handleStartEditUserText(msgId, text, e) {
    const clean = String(text || '').trim()
    if (!clean) return
    const grp = e?.currentTarget?.closest('.userMsgGroup')
    const textEl = grp?.querySelector('.bubble.user > p')
    const tRect = textEl?.getBoundingClientRect()
    setEditingSize(tRect ? { innerWidth: tRect.width, height: tRect.height } : null)
    setEditingMsgId(msgId)
    setEditingText(clean)
  }

  function handleSaveEditUserText(msgIdx, newText) {
    const clean = String(newText || '').trim()
    if (!clean || loading) return
    const truncated = messages.slice(0, msgIdx)
    setEditingMsgId(null)
    setEditingText('')
    setEditingSize(null)
    const nextT = msgIdx === 0 ? deriveSmartTitle(clean, null, null) : null
    if (nextT) setTitle(nextT)
    setMessages(truncated)
    setSessions(prev => prev.map(s => {
      if (s.id !== currentSessionId) return s
      const updatedTitle = (nextT && !s.titleLocked) ? nextT : s.title
      return { ...s, title: updatedTitle, messages: truncated }
    }))
    executeSend(clean, null, currentSessionId, truncated, nextT)
  }
  const [selectedFile, setSelectedFile] = useState(null)

  useEffect(() => {
    const extractFiles = (dt) => {
      if (!dt) return []
      if (dt.files && dt.files.length > 0) return Array.from(dt.files)
      if (dt.items) {
        return Array.from(dt.items).filter(it => it.kind === 'file').map(it => it.getAsFile()).filter(Boolean)
      }
      return []
    }
    const onDragOver = (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault()
    }
    const onDrop = (e) => {
      const files = extractFiles(e.dataTransfer)
      if (files.length > 0) {
        e.preventDefault()
        const _ok = guardSingleFile(files[0]); if (_ok) setSelectedFile(_ok)
      }
    }
    const onPaste = (e) => {
      const files = extractFiles(e.clipboardData)
      if (files.length > 0) {
        e.preventDefault()
        const _ok = guardSingleFile(files[0]); if (_ok) setSelectedFile(_ok)
      }
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    window.addEventListener('paste', onPaste)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
      window.removeEventListener('paste', onPaste)
    }
  }, [])
  const [loading, setLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeViewerDoc, setActiveViewerDoc] = useState(null)

  const messagesEndRef = useRef(null)
  const fileInputRef = useRef(null)
  const homeFileInputRef = useRef(null)

  // Persist sessions to localStorage (NEVER save empty conversations)
  useEffect(() => {
    const valid = sessions.filter(s => s.messages && s.messages.length > 0)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(valid))
  }, [sessions])

  // Scroll to last message / AI card
  const scrollToBottom = () => {
    setTimeout(() => {
      const container = document.querySelector('.messages')
      if (!container) return
      const aiCards = container.querySelectorAll('.bubble.ai')
      if (aiCards.length > 0) {
        aiCards[aiCards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else {
        container.scrollTop = container.scrollHeight
      }
    }, 100)
  }

  useEffect(() => {
    if (view === 'chat') {
      scrollToBottom()
    }
  }, [messages, view])

  function handleNewChat() {
    setCurrentSessionId(null)
    setMessages([])
    setTitle('New conversation')
    setEditingTitle(false)
    setTitleDraft('')
    setSelectedFile(null)
    setActiveViewerDoc(null)
    setView('chat')
  }

  function handleLoadSession(session) {
    setCurrentSessionId(session.id)
    setMessages(session.messages || [])
    setTitle(session.title || 'New conversation')
    setEditingTitle(false)
    setTitleDraft('')
    setSelectedFile(null)
    setActiveViewerDoc(null)
    setView('chat')
  }

  function handleRenameSession(id, newTitle) {
    const clean = newTitle.trim() || 'Untitled audit'
    setSessions(prev => prev.map(s => s.id === id ? { ...s, title: clean, titleLocked: true } : s))
    if (currentSessionId === id) {
      setTitle(clean)
    }
  }

  function commitTitle() {
    const clean = titleDraft.trim()
    if (clean && clean !== title) {
      setTitle(clean)
      if (currentSessionId) {
        handleRenameSession(currentSessionId, clean)
      }
    }
    setEditingTitle(false)
  }

  function handleDeleteSession(id) {
    const idx = sessions.findIndex(s => s.id === id)
    const remaining = sessions.filter(s => s.id !== id)
    setSessions(remaining)
    if (currentSessionId === id) {
      if (remaining.length > 0) {
        const nextSess = remaining[idx >= 0 && idx < remaining.length ? idx : remaining.length - 1]
        handleLoadSession(nextSess)
      } else {
        handleNewChat()
      }
    }
  }

  function openDocument(msg) {
    const meta = msg?.docMeta || msg?.file?.meta || (messages.find(m => m.docMeta)?.docMeta) || {}
    const docObj = {
      name: msg?.file?.name || meta.filename || 'Document',
      viewUrl: meta.view_url
        ? (meta.view_url.startsWith('http') ? meta.view_url : `${import.meta.env.VITE_API_BASE || ''}${meta.view_url}`)
        : (msg?.file?.localBlobUrl || null),
      downloadUrl: meta.url
        ? (meta.url.startsWith('http') ? meta.url : `${import.meta.env.VITE_API_BASE || ''}${meta.url}`)
        : null,
      preview: meta.preview || '',
      rawMeta: meta
    }
    setActiveViewerDoc(docObj)
  }

  function handleStartFromHome(customTitle, initialText, file) {
    const newSessionId = 'lens_' + Date.now()
    setCurrentSessionId(newSessionId)
    setMessages([])
    const initialSmartTitle = deriveSmartTitle(initialText, file?.name, null)
    setTitle(initialSmartTitle)
    setView('chat')

    if (file || initialText) {
      executeSend(initialText, file, newSessionId, [], initialSmartTitle)
    }
  }

  async function executeSend(textToSend, fileToSend, targetSessionId, baseMessages = null, initialTitle = null) {
    let cleanText = (textToSend || '').trim()
    if (/^(?:retry|try\s+again|resend|re-?run)[\s!.,?]*$/i.test(cleanText) && !fileToSend && window.__lastAgentSubmit) {
      cleanText = window.__lastAgentSubmit.text || cleanText
      fileToSend = window.__lastAgentSubmit.file || null
    } else if (cleanText || fileToSend) {
      window.__lastAgentSubmit = { text: cleanText, file: fileToSend || null }
    }
    if (!cleanText && !fileToSend) return

    const currentList = baseMessages !== null ? baseMessages : messages
    const localUrl = fileToSend ? URL.createObjectURL(fileToSend) : null
    const userMsg = {
      id: 'usr_' + Date.now(),
      role: 'user',
      content: cleanText,
      file: fileToSend ? {
        name: fileToSend.name,
        size: (fileToSend.size / 1024).toFixed(1) + ' KB',
        localBlobUrl: localUrl
      } : null
    }

    const nextMessages = [...currentList, userMsg]
    setMessages(nextMessages)
    setInputVal('')
    setSelectedFile(null)
    setLoading(true)

    // Check if session title is already custom-locked by the user
    const sid = targetSessionId || currentSessionId || ('lens_' + Date.now())
    const existingSession = sessions.find(s => s.id === sid)
    const isLocked = existingSession?.titleLocked || false

    let sessionTitle = title
    if (!isLocked && (sessionTitle === 'New conversation' || sessionTitle === 'Conversation' || isGreeting(sessionTitle))) {
      sessionTitle = initialTitle || deriveSmartTitle(cleanText, fileToSend?.name, null)
      setTitle(sessionTitle)
    }

    try {
      const lastReviewMsg = [...currentList].reverse().find(
        m => m.role === 'ai' && m.data && (m.data.publish_readiness || m.data.dimensions || m.data.issues)
      )

      if (!fileToSend && lastReviewMsg && isModifyAffirmative(cleanText)) {
        const prevData = lastReviewMsg.data || {}
        const modPayload = {
          ...prevData,
          type: 'modified_doc',
          auto_show_modified: true,
          message: 'All recommended fixes across every dimension have been applied. Your modified document is ready to view and download below.'
        }

        const aiMsg = {
          id: 'ai_' + Date.now(),
          role: 'ai',
          data: modPayload,
          docMeta: prevData.document_metadata || lastReviewMsg.docMeta || null
        }

        const updatedHistory = nextMessages.map(m =>
          m.id === lastReviewMsg.id
            ? { ...m, data: { ...m.data, auto_show_modified: true } }
            : m
        )
        const finalMessages = [...updatedHistory, aiMsg]
        setMessages(finalMessages)

        if (!currentSessionId) setCurrentSessionId(sid)
        setSessions(prev => {
          const existing = prev.find(s => s.id === sid)
          if (existing) {
            return prev.map(s =>
              s.id === sid
                ? { ...s, messages: finalMessages, updatedAt: Date.now() }
                : s
            )
          }
          return [
            {
              id: sid,
              title: sessionTitle,
              titleLocked: isLocked,
              messages: finalMessages,
              updatedAt: Date.now()
            },
            ...prev
          ]
        })
        return
      }

      const conversationHistory = nextMessages.map(m => ({
        role: m.role,
        content: m.role === 'user' ? m.content : (m.data?.publish_readiness ? m.data.publish_readiness.summary : (m.content || '')),
        data: m.data || null
      }))

      if (fileToSend && typeof fileToSend.arrayBuffer === 'function') {
        try {
          window.__lensOrigFiles = window.__lensOrigFiles || new Map()
          const buf = await fileToSend.arrayBuffer()
          window.__lensOrigFiles.set(fileToSend.name, buf)
        } catch {
          // ignore
        }
      }

      const [response] = await Promise.all([
        reviewContent({
          file: fileToSend,
          text: cleanText,
          conversationHistory
        }),
        new Promise(res => setTimeout(res, 900))
      ])

      if (response.document_metadata && userMsg.file) {
        userMsg.docMeta = response.document_metadata
      }

      const aiMsg = {
        id: 'ai_' + Date.now(),
        role: 'ai',
        data: response,
        docMeta: response.document_metadata || null
      }

      const finalMessages = [...nextMessages, aiMsg]
      setMessages(finalMessages)

      // Enhance title with AI findings if not locked by user
      if (!isLocked) {
        const enhancedTitle = deriveSmartTitle(cleanText, fileToSend?.name, response)
        if (enhancedTitle && enhancedTitle !== 'New conversation') {
          sessionTitle = enhancedTitle
          setTitle(sessionTitle)
        }
      }

      if (!currentSessionId) setCurrentSessionId(sid)

      setSessions(prev => {
        const existing = prev.find(s => s.id === sid)
        if (existing) {
          return prev.map(s => s.id === sid ? {
            ...s,
            title: isLocked ? s.title : sessionTitle,
            titleLocked: isLocked,
            messages: finalMessages,
            updatedAt: Date.now()
          } : s)
        } else {
          return [{
            id: sid,
            title: sessionTitle,
            titleLocked: false,
            messages: finalMessages,
            updatedAt: Date.now()
          }, ...prev]
        }
      })
    } catch (err) {
      const errMsg = {
        id: 'err_' + Date.now(),
        role: 'ai',
        data: {
          type: 'chat',
          message: `LENS encountered a processing error: ${err.message || 'Please retry.'}`
        }
      }
      setMessages([...nextMessages, errMsg])
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    executeSend(inputVal, selectedFile)
  }

  return (
    <div className="app">
      <div className="aurora" />

      {/* HOME VIEW */}
      {view === 'home' && (
        <section id="home">
          <header>
            <div className="word">LENS</div>
            <button className="enter" onClick={() => handleNewChat()} type="button">
              ENTER WORKSPACE ↗
            </button>
          </header>

          <main className="home">
            <div className="eyebrow">CONTENT REVIEWER & CONSISTENCY AUDITOR</div>
            <h1>
              Look closer.<br />
              <span>Publish stronger.</span>
            </h1>
            <p className="sub">
              A focused AI audit space for contracts, policies, specifications, and articles. Auditing clarity, completeness, and consistency before you publish.
            </p>

            <div className="promptGlow">
              <div className="prompt">
                <input
                  type="file" accept={ACCEPT_ATTR}
                  className="fileInput"
                  ref={homeFileInputRef}
                  onChange={e => {
                    const f = e.target.files?.[0]
                    const _ok = guardSingleFile(f); if (_ok) setSelectedFile(_ok); e.target.value = ""
                  }}
                />
                <button
                  className="startAttach"
                  type="button"
                  title="Attach document to review"
                  onClick={() => homeFileInputRef.current?.click()}
                >
                  <svg className="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="m21.4 11.6-8.9 8.9a6 6 0 0 1-8.5-8.5l9.3-9.3a4 4 0 0 1 5.7 5.7l-9.3 9.3a2 2 0 0 1-2.8-2.8l8.6-8.6" />
                  </svg>
                </button>
                <input
                  placeholder="Ask LENS to review, or attach a document..."
                  value={inputVal}
                  onChange={e => setInputVal(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleStartFromHome(null, inputVal, selectedFile)
                    }
                  }}
                />
                <button
                  className="send"
                  type="button"
                  onClick={() => handleStartFromHome(null, inputVal, selectedFile)}
                >
                  <svg className="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h13" />
                    <path d="m13 7 5 5-5 5" />
                  </svg>
                </button>
              </div>
            </div>

            {selectedFile && (
              <div style={{ display: 'flex', justifyContent: 'center', width: '100%', marginTop: '14px' }}>
                <div className="filePill">
                  <svg className="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="m21.4 11.6-8.9 8.9a6 6 0 0 1-8.5-8.5l9.3-9.3a4 4 0 0 1 5.7 5.7l-9.3 9.3a2 2 0 0 1-2.8-2.8l8.6-8.6" />
                  </svg>
                  <span>Attached · {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)</span>
                  <button type="button" onClick={() => setSelectedFile(null)} aria-label="Remove attachment">×</button>
                </div>
              </div>
            )}

            <div className="recentGroup">
              <div className="recentOnly">
                <span>RECENT CONVERSATIONS</span>
              </div>

              <div className="cards">
                {sessions.length > 0 ? (
                  sessions.slice(0, 3).map(s => (
                    <button
                      key={s.id}
                      className="card"
                      type="button"
                      onClick={() => handleLoadSession(s)}
                    >
                      <small>{formatTimestamp(s.updatedAt || s.timestamp)}</small>
                      <b>{s.title}</b>
                      <p>{getPreview(s.messages)}</p>
                    </button>
                  ))
                ) : (
                  <div className="card emptyCard">
                    <small>NOTHING YET</small>
                    <b>No audits yet</b>
                    <p>Message LENS or attach a document above to begin.</p>
                  </div>
                )}
                {sessions.length > 3 && (
                  <button
                    type="button"
                    className="seeMoreOnly"
                    onClick={() => { setSidebarOpen(window.innerWidth <= 768); setView('chat'); }}
                  >
                    SEE MORE <span>+</span>
                  </button>
                )}
              </div>
            </div>
          </main>
        </section>
      )}

      {/* CHAT VIEW */}
      {view === 'chat' && (
        <section className="chatPage">
          <div className={`layout${activeViewerDoc ? ' withViewer' : ''}`}>
            {/* Sidebar */}
            <LensSidebar
              sessions={sessions}
              currentSessionId={currentSessionId}
              onNew={handleNewChat}
              onLoad={handleLoadSession}
              onClose={() => setSidebarOpen(false)}
              isOpen={sidebarOpen}
              onRename={handleRenameSession}
              onDelete={handleDeleteSession}
            />

            {/* Main Chat Area */}
            <main className="chat">
              {/* Header: Clickable inline editable title */}
              <div className="chatHead">
                <div>
                  {editingTitle ? (
                    <input
                      autoComplete="off"
                      autoFocus
                      className="titleInput"
                      value={titleDraft}
                      maxLength={60}
                      onChange={e => setTitleDraft(e.target.value)}
                      onBlur={commitTitle}
                      onKeyDown={e => {
                        if (e.key === 'Enter') commitTitle()
                        if (e.key === 'Escape') setEditingTitle(false)
                      }}
                    />
                  ) : (
                    <b
                      id="title"
                      className="titleEditable"
                      title="Click to rename"
                      onClick={() => {
                        setTitleDraft(title)
                        setEditingTitle(true)
                      }}
                    >
                      {title || 'New conversation'}
                    </b>
                  )}
                  <small>CONTENT AUDIT WORKSPACE</small>
                </div>
                <div className="mobileActions">
                  <button
                    className="mobileMenu"
                    type="button"
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                  >
                    <span>RECENT</span>
                  </button>
                  <button
                    className="ghost"
                    type="button"
                    onClick={() => setView('home')}
                  >
                    <svg className="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="m3 10 9-7 9 7" />
                      <path d="M5 9v11h14V9" />
                      <path d="M9 20v-6h6v6" />
                    </svg>
                    <span style={{ marginLeft: 6 }}>HOME</span>
                  </button>
                </div>
              </div>

              {/* Messages Container */}
              <div className="messages">
                {messages.length === 0 && !loading && (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#849bb4', maxWidth: '520px', margin: '0 auto', padding: '24px' }}>
                    <div style={{ display: 'inline-flex', padding: '13px', borderRadius: '14px', background: 'rgba(7, 140, 255, 0.1)', border: '1px solid rgba(7, 140, 255, 0.25)', color: '#38bdf8', marginBottom: '14px' }}>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                    </div>
                    <b style={{ display: 'block', color: '#fff', fontSize: '18px' }}>Start a new 10-dimension audit with LENS</b>
                    <p style={{ fontSize: '14.5px', lineHeight: '1.65', marginTop: '10px', marginBottom: 0 }}>
                      Upload a draft policy, notice, or communication — or paste your text below — to score all 10 RAG governance dimensions, pinpoint exact clause fixes, and generate a ready-to-publish document.
                    </p>
                  </div>
                )}

                {messages.map((msg, idx) => {
                  if (msg.role === 'user') {
                    const hasUserText = Boolean(msg.content && String(msg.content).trim())
                    const isEditing = editingMsgId === msg.id
                    return (
                      <div key={msg.id} className="userMsgGroup">
                        <div className="bubble user">
                          {msg.file && (
                            <button
                              type="button"
                              className="userFileCard"
                              onClick={() => openDocument(msg)}
                              title="Open document"
                            >
                              <div className="userFileHeader">
                                <div className="userFileLeft">
                                  <span className="userFileIcon" aria-hidden="true">
                                    <svg className="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                      <polyline points="14 2 14 8 20 8" />
                                    </svg>
                                  </span>
                                  <div className="userFileInfo">
                                    <span className="userFileName">{msg.file.name}</span>
                                    <span className="userFileMeta">{msg.file.size}</span>
                                  </div>
                                </div>
                                <span className="userFileViewBtn">Open</span>
                              </div>
                            </button>
                          )}
                          {isEditing ? (
                            <div
                              className="userInlineWrap"
                              style={editingSize ? { minWidth: `${editingSize.innerWidth}px`, minHeight: `${editingSize.height}px` } : undefined}
                            >
                              <div className="userInlineMirror" aria-hidden="true">{editingText + '\u200b'}</div>
                              <textarea
                                className="userInlineTextarea"
                                value={editingText}
                                onFocus={e => {
                                  const len = e.currentTarget.value.length
                                  e.currentTarget.setSelectionRange(len, len)
                                }}
                                onChange={e => setEditingText(e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault()
                                    handleSaveEditUserText(idx, editingText)
                                  } else if (e.key === 'Escape') {
                                    setEditingMsgId(null)
                                    setEditingText('')
                                    setEditingSize(null)
                                  }
                                }}
                                autoFocus
                              />
                            </div>
                          ) : (
                            hasUserText && <p>{msg.content}</p>
                          )}
                        </div>
                        {hasUserText && (
                          <div className="userMsgActions">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  className="userInlineCancelBtn"
                                  onClick={() => {
                                    setEditingMsgId(null)
                                    setEditingText('')
                                    setEditingSize(null)
                                  }}
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  className="userInlineSaveBtn"
                                  disabled={!editingText.trim()}
                                  onClick={() => handleSaveEditUserText(idx, editingText)}
                                >
                                  Send
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className={`userMsgActionBtn${copiedMsgId === msg.id ? ' copied' : ''}`}
                                  onClick={() => handleCopyUserText(msg.id, msg.content)}
                                  title={copiedMsgId === msg.id ? 'Copied' : 'Copy'}
                                  aria-label="Copy"
                                >
                                  {copiedMsgId === msg.id ? (
                                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  ) : (
                                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                    </svg>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  className="userMsgActionBtn"
                                  onClick={e => handleStartEditUserText(msg.id, msg.content, e)}
                                  title="Edit"
                                  aria-label="Edit"
                                >
                                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 20h9" />
                                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                  </svg>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  }

                  // AI Answer Card
                  const fallbackDocMeta =
                    msg.docMeta ||
                    msg.data?.document_metadata ||
                    [...messages].reverse().find(m => m.docMeta)?.docMeta ||
                    null
                  return (
                    <div key={msg.id} className="bubble ai">
                      <LensResultCard
                        data={msg.data}
                        docMeta={fallbackDocMeta}
                        guardrails={msg.data?.guardrails || msg.guardrails}
                        onOpenDocument={meta =>
                          openDocument({
                            docMeta: meta,
                            file: { name: meta?.filename || 'Fixed_Document.html' }
                          })
                        }
                      />
                    </div>
                  )
                })}

                {loading && (
                  <div className="thinking">
                    <span className="thinkName">LENS</span>
                    <span className="bars">
                      <i /><i /><i /><i />
                    </span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <div className="composerArea">
                {selectedFile && (
                  <div style={{ display: 'flex', justifyContent: 'center', width: '100%', margin: '0 auto 10px' }}>
                    <div className="attachedRow composerAttached">
                      <span className="attachChip">
                        <span className="attachName">{selectedFile.name}</span>
                        <button
                          type="button"
                          className="attachRemove"
                          aria-label={`Remove ${selectedFile.name}`}
                          onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = '' }}
                        >
                          ×
                        </button>
                      </span>
                    </div>
                  </div>
                )}
                <div className="composer">
                  <form onSubmit={handleSubmit}>
                    <input
                      type="file" accept={ACCEPT_ATTR}
                      className="fileInput"
                      ref={fileInputRef}
                      onChange={e => {
                        const f = e.target.files?.[0]
                        const _ok = guardSingleFile(f); if (_ok) setSelectedFile(_ok); e.target.value = ""
                      }}
                    />
                    <button
                      className="plus"
                      type="button"
                      title="Attach document to review"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <svg className="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="m21.4 11.6-8.9 8.9a6 6 0 0 1-8.5-8.5l9.3-9.3a4 4 0 0 1 5.7 5.7l-9.3 9.3a2 2 0 0 1-2.8-2.8l8.6-8.6" />
                      </svg>
                    </button>
                    <input
                      placeholder="Message LENS or attach a document to audit..."
                      value={inputVal}
                      onChange={e => setInputVal(e.target.value)}
                      disabled={loading}
                    />
                    <button className="chatSend" type="submit" disabled={loading}>
                      <svg className="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M5 12h13" />
                        <path d="m13 7 5 5-5 5" />
                      </svg>
                    </button>
                  </form>
                </div>
                <div className="fine">
                  ENTERPRISE BFSI · CONTENT AUDITOR · ZERO HALLUCINATIONS · SECURE & SANITIZED
                </div>
              </div>
            </main>

            {/* Document Viewer Side-Panel */}
            {activeViewerDoc && (
              <DocumentViewer
                doc={activeViewerDoc}
                onClose={() => setActiveViewerDoc(null)}
              />
            )}
          </div>
        </section>
      )}
    </div>
  )
}
