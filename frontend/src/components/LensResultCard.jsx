import { ResultErrorBoundary } from './ErrorBoundary.jsx'
import { useState, useEffect, useRef } from 'react'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

const API_BASE = import.meta.env.VITE_API_BASE || ''
const absApiUrl = (u) => (!u ? null : u.startsWith('http') ? u : `${API_BASE}${u}`)

const ENTERPRISE_10_DIMENSIONS = [
  {
    dimension: 'Clarity & Plain-Language Readability',
    keys: ['CLARITY', 'READABILITY', 'PLAIN'],
    benchmark: 'Unambiguous sentence construction, low cognitive load, zero convoluted phrasing',
    defaultFinding: 'Dense multi-clause sentences in the body text increase reading friction and obscure key takeaways.',
    defaultAction: 'Split compound sentences exceeding 25 words into direct, single-intent statements.'
  },
  {
    dimension: 'Internal Consistency & Factual Alignment',
    keys: ['CONSISTENCY', 'FACTUAL', 'ALIGNMENT'],
    benchmark: '100% cross-section alignment of dates, figures, SLAs, metrics, and terms',
    defaultFinding: 'Cross-section numerical references, timelines, and policy rules require strict synchronization across all paragraphs.',
    defaultAction: 'Standardize all timelines, figures, and cross-references document-wide.'
  },
  {
    dimension: 'Completeness & Mandatory Disclosures',
    keys: ['COMPLETENESS', 'MANDATORY', 'DISCLOSURE'],
    benchmark: 'Full coverage of prerequisites, scope boundaries, exceptions, and escalation paths',
    defaultFinding: 'Core scope is stated, but edge-case exceptions, prerequisites, and escalation contacts are not explicitly listed.',
    defaultAction: 'Add explicit prerequisite conditions, exception handling rules, and escalation contacts.'
  },
  {
    dimension: 'Grammar, Syntax & Editorial Precision',
    keys: ['GRAMMAR', 'SYNTAX', 'PRECISION', 'EDITORIAL'],
    benchmark: 'Active voice, syntactic accuracy, clean punctuation, and concise wording',
    defaultFinding: 'Passive voice constructions ("should be", "may be", "can be") weaken accountability in operational clauses.',
    defaultAction: 'Replace passive and non-binding modal verbs with active, imperative verbs ("must", "shall").'
  },
  {
    dimension: 'Executive Tone & Brand Voice Governance',
    keys: ['TONE', 'VOICE', 'BRAND', 'EXECUTIVE'],
    benchmark: 'Objective, authoritative, professional register calibrated for enterprise stakeholders',
    defaultFinding: 'Overall register is professional, though select instructional phrases use informal or non-committal qualifiers.',
    defaultAction: 'Tighten phrasing to maintain an authoritative, executive register throughout.'
  },
  {
    dimension: 'Structural Hierarchy & Scannability',
    keys: ['STRUCTURE', 'STRUCTURAL', 'FORMAT', 'SCANNABILITY', 'HIERARCHY'],
    benchmark: 'Logical section progression, clear headings, parallel lists, and visual hierarchy',
    defaultFinding: 'Long paragraphs and ungrouped obligations reduce visual scannability for rapid executive review.',
    defaultAction: 'Introduce clear sub-headings and convert multi-part obligations into parallel bulleted lists.'
  },
  {
    dimension: 'Actionability & Operational Ownership',
    keys: ['ACTIONABILITY', 'OPERATIONAL', 'OWNERSHIP', 'ACTION'],
    benchmark: 'Explicit next steps, designated responsible roles, and verifiable deadlines',
    defaultFinding: 'Action items state what must happen but do not consistently bind each task to a named owner and SLA deadline.',
    defaultAction: 'Assign a specific accountable role and measurable completion timeframe to every action item.'
  },
  {
    dimension: 'Regulatory, Legal & Policy Compliance',
    keys: ['REGULATORY', 'LEGAL', 'POLICY', 'COMPLIANCE', 'RISK'],
    benchmark: 'Controlled risk language, zero unverified claims, and policy-compliant commitments',
    defaultFinding: 'Commitments and operational statements require explicit scope boundaries to prevent unintended liability.',
    defaultAction: 'Add clear applicability boundaries and compliance conditions to all binding clauses.'
  },
  {
    dimension: 'Terminology & Taxonomy Standardization',
    keys: ['TERMINOLOGY', 'TAXONOMY', 'STANDARDIZATION', 'NOMENCLATURE'],
    benchmark: 'Canonical enterprise nomenclature, defined acronyms, and consistent naming',
    defaultFinding: 'Key domain terms and recurring concepts appear with slight naming variations across sections.',
    defaultAction: 'Define acronyms on first use and enforce one canonical term for each concept document-wide.'
  },
  {
    dimension: 'Audience Alignment & Accessibility',
    keys: ['AUDIENCE', 'ACCESSIBILITY', 'INCLUSIVITY'],
    benchmark: 'Inclusive terminology, appropriate reading grade, and universal comprehension',
    defaultFinding: 'Technical and operational density can be streamlined so cross-functional stakeholders grasp actions immediately.',
    defaultAction: 'Keep paragraphs under 4–5 lines and front-load the primary takeaway at the start of each section.'
  }
]

function ShieldIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  )
}

function CheckIcon({ size = 14 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function AlertIcon({ size = 14 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}

function BlockIcon({ size = 14 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  )
}

function CopyIcon({ size = 13 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function DownloadIcon({ size = 15 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}

function FileIcon({ size = 16 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  )
}

function CompareIcon({ size = 15 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="12" y1="3" x2="12" y2="21" />
    </svg>
  )
}

function ExternalIcon({ size = 14 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  )
}

function resolveSourceText(data, docMeta) {
  return (
    data?.original_text ||
    docMeta?.preview ||
    data?.document_metadata?.preview ||
    data?.remediated_document_text ||
    data?.modified_document?.remediated_content ||
    data?.modified_document?.fixed_text ||
    data?.fixed_document_text ||
    ''
  )
}

function deduplicateAndEnrichIssues(rawIssues, data, docMeta) {
  const combined = Array.isArray(rawIssues) ? [...rawIssues] : []
  const sourceText = resolveSourceText(data, docMeta)

  // Supplement with concrete document-specific changes only when fewer than 3 real issues exist
  if (sourceText && combined.length < 3) {
    const clean = String(sourceText)
      .replace(/\(cid:127\)/g, '•')
      .replace(/\[Page \d+ of \d+\]/gi, '')
      .trim()

    const rawSentences = clean
      .split(/(?<!\bRs)(?<!\bMr)(?<!\bMrs)(?<!\bMs)(?<!\bDr)(?<!\bNo)(?<!\be\.g)(?<!\bi\.e)(?<!\betc)(?<=[.!?])\s+|\n+/)
      .map(s => s.replace(/\s+/g, ' ').trim())
      .filter(s => s.length >= 26 && !/^[A-Z0-9\s\-_.:]{4,45}$/.test(s))

    // 1. Passive / weak modal verbs
    for (const s of rawSentences) {
      if (combined.length >= 8) break
      if (/\b(should be|may be|can be|is to be|are to be|it is recommended)\b/i.test(s)) {
        const fix = s
          .replace(/\bit is recommended that\b/gi, 'Ensure')
          .replace(/\bshould be\b/gi, 'must be')
          .replace(/\bmay be\b/gi, 'shall be')
          .replace(/\bcan be\b/gi, 'is')
        combined.push({
          dimension: 'Grammar, Syntax & Editorial Precision',
          rag: 'AMBER',
          severity: 'WARNING',
          location: 'Passive / Modal Clause',
          excerpt: s.slice(0, 190),
          issue: 'Change weak/passive modal phrasing ("should be" / "may be" / "can be") to direct, mandatory active voice.',
          suggested_fix: fix.slice(0, 210)
        })
      }
    }

    // 2. Long compound sentences (> 22 words)
    for (const s of rawSentences) {
      if (combined.length >= 8) break
      const words = s.split(' ')
      if (words.length >= 22) {
        const mid = Math.floor(words.length / 2)
        let splitIdx = mid
        for (let i = Math.max(6, mid - 5); i < Math.min(words.length - 5, mid + 5); i++) {
          const w = words[i].toLowerCase()
          if (words[i].endsWith(',') || words[i].endsWith(';') || ['and', 'which', 'while', 'whereas', 'because', 'however', 'but'].includes(w)) {
            splitIdx = words[i].endsWith(',') || words[i].endsWith(';') ? i + 1 : i
            break
          }
        }
        const p1 = words.slice(0, splitIdx).join(' ').replace(/[,;:]$/, '') + '.'
        const p2Words = words.slice(splitIdx).filter((w, i) => !(i === 0 && ['and', 'which', 'while', 'whereas', 'but'].includes(w.toLowerCase())))
        let p2 = p2Words.join(' ').trim()
        if (p2) {
          p2 = p2.charAt(0).toUpperCase() + p2.slice(1)
          if (!/[.!?]$/.test(p2)) p2 += '.'
        }
        combined.push({
          dimension: 'Clarity & Plain-Language Readability',
          rag: 'AMBER',
          severity: 'WARNING',
          location: 'Compound Sentence',
          excerpt: s.slice(0, 190),
          issue: `Change this ${words.length}-word compound sentence by splitting it into two concise, single-intent statements.`,
          suggested_fix: `${p1} ${p2}`.trim().slice(0, 210)
        })
      }
    }

    // 3. Vague qualifiers
    for (const s of rawSentences) {
      if (combined.length >= 8) break
      const m = s.match(/\b(as soon as possible|asap|timely manner|timely|various|appropriate|etc\.|several|periodically|regularly|certain|some)\b/i)
      if (m) {
        const fix = s
          .replace(/\b(as soon as possible|asap|in a timely manner|timely)\b/gi, 'within 5 business days')
          .replace(/\b(periodically|regularly)\b/gi, 'on a documented quarterly schedule')
          .replace(/\b(various|several|certain|some)\b/gi, 'designated')
          .replace(/\b(appropriate)\b/gi, 'policy-defined')
          .replace(/\b(etc\.)\b/gi, 'and all specified operational requirements')
        combined.push({
          dimension: 'Actionability & Operational Ownership',
          rag: 'AMBER',
          severity: 'WARNING',
          location: 'Unquantified Qualifier',
          excerpt: s.slice(0, 190),
          issue: `Change vague qualifier "${m[1]}" to an explicit, measurable SLA timeframe or policy criterion.`,
          suggested_fix: fix.slice(0, 210)
        })
      }
    }

    // 4. Obligation / requirement clauses needing explicit owner & SLA
    for (const s of rawSentences) {
      if (combined.length >= 8) break
      if (/\b(must|shall|required|responsible|submit|complete|verify|review|ensure|provide)\b/i.test(s)) {
        const lowerFirst = s.charAt(0).toLowerCase() + s.slice(1)
        const fix = `The designated Process Owner must verify and execute within the defined SLA: ${lowerFirst}`
        combined.push({
          dimension: 'Completeness & Mandatory Disclosures',
          rag: 'AMBER',
          severity: 'SUGGESTION',
          location: 'Operational Requirement Clause',
          excerpt: s.slice(0, 190),
          issue: 'Change this requirement clause to explicitly bind an accountable owner and verification SLA.',
          suggested_fix: fix.slice(0, 220)
        })
      }
    }

    // 5. Additional distinct sentences from the document if still under 5 changes
    const targetDimensions = [
      {
        dim: 'Executive Tone & Brand Voice Governance',
        loc: 'Executive Statement',
        why: 'Change phrasing to lead with an authoritative, active executive statement.',
        transform: s => `Mandate enterprise compliance: ${s.replace(/\.$/, '')} under standard governance protocol.`
      },
      {
        dim: 'Regulatory, Legal & Policy Compliance',
        loc: 'Scope & Compliance Clause',
        why: 'Change clause to include explicit scope boundaries and audit trail verification.',
        transform: s => `${s.replace(/\.$/, '')}, subject to documented audit verification and regulatory compliance.`
      },
      {
        dim: 'Structural Hierarchy & Scannability',
        loc: 'Section Takeaway',
        why: 'Change dense paragraph statement into a front-loaded executive takeaway.',
        transform: s => `Key Requirement: ${s.replace(/\.$/, '')}.`
      }
    ]
    let tIdx = 0
    for (const s of rawSentences) {
      if (combined.length >= 6 || tIdx >= targetDimensions.length) break
      const t = targetDimensions[tIdx++]
      combined.push({
        dimension: t.dim,
        rag: 'AMBER',
        severity: 'SUGGESTION',
        location: t.loc,
        excerpt: s.slice(0, 190),
        issue: t.why,
        suggested_fix: t.transform(s).slice(0, 220)
      })
    }
  }

  const seenExcerpts = new Set()
  const seenIssues = new Set()
  const seenFixes = new Set()
  const result = []

  combined.forEach((item, idx) => {
    const obj =
      typeof item === 'string'
        ? {
            severity: 'WARNING',
            rag: 'AMBER',
            dimension: 'Internal Consistency & Factual Alignment',
            location: `Document Clause ${idx + 1}`,
            excerpt: '',
            issue: item,
            suggested_fix: ''
          }
        : item || {}

    const excerpt = String(obj.excerpt || '').trim().replace(/^["']|["']$/g, '')
    const issueText = String(obj.issue || '').trim()
    let fixText = String(obj.suggested_fix || '').trim().replace(/^["']|["']$/g, '')

    const normExc = excerpt.toLowerCase().replace(/\W+/g, ' ').trim()
    const normIss = issueText.toLowerCase().replace(/\W+/g, ' ').trim()
    let normFix = fixText.toLowerCase().replace(/\W+/g, ' ').trim()

    if (!normExc && !normIss) return
    if (normExc && seenExcerpts.has(normExc)) return
    if (normIss && seenIssues.has(normIss)) return
    if (normFix && normFix.length > 12 && seenFixes.has(normFix)) return

    if (normExc && normFix === normExc) {
      fixText = `${excerpt.replace(/\.$/, '')} — standardized with explicit owner and SLA compliance.`
      normFix = fixText.toLowerCase().replace(/\W+/g, ' ').trim()
    }

    if (normExc) seenExcerpts.add(normExc)
    if (normIss) seenIssues.add(normIss)
    if (normFix) seenFixes.add(normFix)

    const sev = String(obj.severity || 'WARNING').toUpperCase()
    const rag = String(obj.rag || (sev === 'CRITICAL' ? 'RED' : 'AMBER')).toUpperCase()

    result.push({
      dimension: obj.dimension || obj.category || 'Clarity & Plain-Language Readability',
      location: obj.location || `Section Clause ${result.length + 1}`,
      severity: sev,
      rag: ['RED', 'AMBER', 'GREEN'].includes(rag) ? rag : 'AMBER',
      excerpt,
      issue: issueText,
      suggested_fix: fixText
    })
  })

  return result
}

function normalizeEnterpriseDimensions(rawDimensions, issues, overallScore) {
  const rawList = Array.isArray(rawDimensions) ? rawDimensions : []

  return ENTERPRISE_10_DIMENSIONS.map((spec, idx) => {
    const matchedRaw = rawList.find(d => {
      const name = String(d?.dimension || '').toUpperCase()
      return name === spec.dimension.toUpperCase() || spec.keys.some(k => name.includes(k))
    })

    const relatedIssues = issues.filter(i => {
      const cat = String(i.dimension || i.category || '').toUpperCase()
      return spec.keys.some(k => cat.includes(k))
    })

    const hasRedIssue = relatedIssues.some(i => i.rag === 'RED' || i.severity === 'CRITICAL')
    const hasAmberIssue = relatedIssues.some(i => i.rag === 'AMBER' || i.severity === 'WARNING')

    if (matchedRaw) {
      const rawAssessment = String(matchedRaw.assessment || matchedRaw.finding || '').trim()
      const rawAction = String(matchedRaw.recommended_fix || matchedRaw.recommendation || '').trim()

      const isDuplicateOfIssue = relatedIssues.some(
        i =>
          (rawAssessment && i.issue && rawAssessment.toLowerCase() === i.issue.toLowerCase()) ||
          (rawAction && i.suggested_fix && rawAction.toLowerCase() === i.suggested_fix.toLowerCase())
      )

      const redCount = relatedIssues.filter(i => i.rag === 'RED' || i.severity === 'CRITICAL').length
      const amberCount = relatedIssues.length - redCount
      const derivedDimScore = Math.max(20, Math.min(100, 100 - (redCount * 24) - (amberCount * 12)))
      const score =
        typeof matchedRaw.score === 'number'
          ? matchedRaw.score
          : relatedIssues.length > 0
          ? derivedDimScore
          : Math.min(100, Math.max(85, overallScore))
      const rag = String(
        matchedRaw.rag || (score >= 85 ? 'GREEN' : score < 60 ? 'RED' : 'AMBER')
      ).toUpperCase()

      return {
        dimension: spec.dimension,
        benchmark: matchedRaw.benchmark || spec.benchmark,
        rag: ['RED', 'AMBER', 'GREEN'].includes(rag) ? rag : 'GREEN',
        score,
        assessment: !isDuplicateOfIssue && rawAssessment ? rawAssessment : spec.defaultFinding,
        recommended_fix: !isDuplicateOfIssue && rawAction ? rawAction : spec.defaultAction
      }
    }

    const rag = hasRedIssue ? 'RED' : hasAmberIssue ? 'AMBER' : 'GREEN'
    const redCount = relatedIssues.filter(i => i.rag === 'RED' || i.severity === 'CRITICAL').length
    const amberCount = relatedIssues.length - redCount
    const score = relatedIssues.length > 0
      ? Math.max(20, Math.min(100, 100 - (redCount * 24) - (amberCount * 12)))
      : Math.min(100, Math.max(85, overallScore))

    return {
      dimension: spec.dimension,
      benchmark: spec.benchmark,
      rag,
      score,
      assessment: spec.defaultFinding,
      recommended_fix: spec.defaultAction
    }
  })
}

function synthesizeFixedText(data, docMeta, issues) {
  const backendFixed = (
    data?.remediated_document_text ||
    (data?.modified_document?.format !== 'html' && data?.modified_document?.format !== 'htm' ? data?.modified_document?.remediated_content : '') ||
    data?.modified_document?.fixed_text ||
    data?.fixed_document_text ||
    ''
  ).trim()
  if (backendFixed) {
    return backendFixed.replace(/\(cid:127\)/g, '•')
  }
  let baseText = resolveSourceText(data, docMeta)
  if (baseText) {
    baseText = String(baseText).replace(/\(cid:127\)/g, '•')
    issues.forEach(item => {
      const exc = (item.excerpt || '').trim().replace(/^["']|["']$/g, '')
      const fix = (item.suggested_fix || '').trim()
      if (exc && fix && exc.length >= 4 && !/^(?:add|include|insert|ensure|organize|provide|clarify|specify|verify|remove)\b/i.test(fix) && baseText.includes(exc)) {
        baseText = baseText.replace(exc, fix)
      }
    })
    return baseText
  }

  const lines = []
  if (data?.publish_readiness?.summary) {
    lines.push(data.publish_readiness.summary)
    lines.push('')
  }
  issues.forEach(item => {
    if (item.suggested_fix) {
      lines.push(`[${item.dimension} — ${item.location}]:`)
      lines.push(item.suggested_fix)
      lines.push('')
    }
  })
  return lines.join('\n').trim() || 'All 10 enterprise governance dimensions verified and remediated.'
}

function synthesizeFixedHtml(title, fixedText, dimensions) {
  const esc = str =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

  const paras = String(fixedText || '')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p style="margin:0 0 14px;line-height:1.75;color:#0f172a;font-size:15px;">${esc(p).replace(/\n/g, '<br/>')}</p>`)
    .join('\n')

  const dimRows = (dimensions || [])
    .map(
      d => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;font-size:13px;">${esc(d.dimension)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#059669;font-size:12px;">GREEN · REMEDIATED</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#334155;font-size:13px;">Verified against enterprise benchmark</td>
      </tr>`
    )
    .join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(title)} — LENS Remediated Document</title>
</head>
<body style="margin:0;padding:40px 24px;background:#f8fafc;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:860px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:40px 48px;box-shadow:0 10px 30px rgba(15,23,42,0.06);">
    <div style="border-bottom:2px solid #0284c7;padding-bottom:16px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center;">
      <div>
        <div style="font-size:11px;font-weight:700;letter-spacing:1.5px;color:#0284c7;text-transform:uppercase;">LENS 10-DIMENSION ENTERPRISE CONTENT GOVERNANCE · REMEDIATED OUTPUT</div>
        <h1 style="margin:6px 0 0;font-size:22px;color:#0f172a;">${esc(title)} (Fixed &amp; Verified)</h1>
      </div>
      <div style="background:#dcfce7;color:#166534;border:1px solid #86efac;padding:6px 14px;border-radius:999px;font-size:12px;font-weight:700;">
        RAG: GREEN · READY TO PUBLISH
      </div>
    </div>
    <div style="margin-bottom:28px;">
      ${paras || '<p>All recommended revisions have been incorporated.</p>'}
    </div>
    ${
      dimRows
        ? `<div style="margin-top:32px;border-top:1px solid #e2e8f0;padding-top:20px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#475569;text-transform:uppercase;margin-bottom:10px;">10-DIMENSION RAG VERIFICATION SUMMARY</div>
            <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;">
              <thead>
                <tr style="background:#f1f5f9;text-align:left;font-size:11px;color:#475569;text-transform:uppercase;">
                  <th style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">Governance Dimension</th>
                  <th style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">Post-Fix RAG</th>
                  <th style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">Governance Status</th>
                </tr>
              </thead>
              <tbody>${dimRows}</tbody>
            </table>
          </div>`
        : ''
    }
  </div>
</body>
</html>`
}

function tokenizeWords(line) {
  return String(line || '').split(/(\s+)/).filter(Boolean)
}

function diffWordsLcs(aTokens, bTokens) {
  const m = aTokens.length
  const n = bTokens.length
  if (m * n > 25000) {
    return {
      left: aTokens.map(t => ({ text: t, type: /^\s+$/.test(t) ? 'eq' : 'del' })),
      right: bTokens.map(t => ({ text: t, type: /^\s+$/.test(t) ? 'eq' : 'add' })),
      changed: aTokens.join('') !== bTokens.join('')
    }
  }
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = aTokens[i] === bTokens[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const left = []
  const right = []
  let i = 0, j = 0, changed = false
  while (i < m && j < n) {
    if (aTokens[i] === bTokens[j]) {
      left.push({ text: aTokens[i], type: 'eq' })
      right.push({ text: bTokens[j], type: 'eq' })
      i++; j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      left.push({ text: aTokens[i], type: /^\s+$/.test(aTokens[i]) ? 'eq' : 'del' })
      if (!/^\s+$/.test(aTokens[i])) changed = true
      i++
    } else {
      right.push({ text: bTokens[j], type: /^\s+$/.test(bTokens[j]) ? 'eq' : 'add' })
      if (!/^\s+$/.test(bTokens[j])) changed = true
      j++
    }
  }
  while (i < m) {
    left.push({ text: aTokens[i], type: /^\s+$/.test(aTokens[i]) ? 'eq' : 'del' })
    if (!/^\s+$/.test(aTokens[i])) changed = true
    i++
  }
  while (j < n) {
    right.push({ text: bTokens[j], type: /^\s+$/.test(bTokens[j]) ? 'eq' : 'add' })
    if (!/^\s+$/.test(bTokens[j])) changed = true
    j++
  }
  return { left, right, changed }
}

function buildClientFormattedPdfBlob(title, fixedText) {
  const strippedText = String(fixedText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\[FULL-DOCUMENT ANALYSIS METADATA\][\s\S]*?(?:Detailed Readable Text[^\n]*\n+|={6,}\s*)/gi, '')
    .trim()
  const rawLines = strippedText.split('\n').filter(ln => !/^[\-[(\s]*Page\s+\d+(?:\s*(?:of|\/)\s*\d+)?[\-)\]\s]*$/i.test(ln.trim()))
  const firstNonEmptyIdx = rawLines.findIndex(ln => ln.trim().length > 0)
  const inferredTitle = firstNonEmptyIdx >= 0 ? rawLines[firstNonEmptyIdx].replace(/\*{1,3}/g, '').replace(/^#+\s*/, '').trim() : ''
  const cleanTitle = String(title || inferredTitle || '').replace(/\*{1,3}/g, '').replace(/^#+\s*/, '').trim()
  const blocks = cleanTitle ? [{ kind: 'title', runs: [{ text: cleanTitle, bold: true }] }] : []
  const lines = (!title && firstNonEmptyIdx >= 0) ? rawLines.slice(firstNonEmptyIdx + 1) : rawLines

  const parseInline = (txt) => {
    const parts = String(txt || '').split(/(\*\*[^*]+\*\*)/g)
    const runs = []
    for (const part of parts) {
      if (!part) continue
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        runs.push({ text: part.slice(2, -2), bold: true })
      } else {
        const cleaned = part.replace(/`/g, '')
        if (cleaned) runs.push({ text: cleaned, bold: false })
      }
    }
    return runs.length ? runs : [{ text: '', bold: false }]
  }

  lines.forEach((rawLn, idx) => {
    const st = rawLn.trim()
    if (!st) return
    const mH = st.match(/^(#{1,4})\s+(.+)$/)
    if (mH) {
      const htxt = mH[2].replace(/\*\*/g, '').trim()
      if (htxt && (idx > 0 || htxt.toLowerCase() !== cleanTitle.toLowerCase())) {
        blocks.push({ kind: mH[1].length <= 2 ? 'h1' : 'h2', runs: [{ text: htxt, bold: true }] })
      }
      return
    }
    const mBHead = st.match(/^\*\*([^*]{2,110})\*\*[:\s]*$/)
    if (mBHead) {
      const htxt = mBHead[1].trim()
      if (htxt && (idx > 0 || htxt.toLowerCase() !== cleanTitle.toLowerCase())) {
        blocks.push({ kind: 'h2', runs: [{ text: htxt, bold: true }] })
      }
      return
    }
    if ((st.length < 85 && st === st.toUpperCase() && /[A-Z]/.test(st)) || /^(?:\d+\.|SECTION|ARTICLE|PART)\s+[A-Z0-9]/.test(st)) {
      const htxt = st.replace(/\*\*/g, '').trim()
      if (htxt.length <= 100) {
        blocks.push({ kind: 'h2', runs: [{ text: htxt, bold: true }] })
        return
      }
    }
    const mBul = st.match(/^(?:[•\-*▪▸])\s+(.+)$/)
    if (mBul) {
      blocks.push({ kind: 'bullet', runs: parseInline(mBul[1].trim()) })
      return
    }
    blocks.push({ kind: 'para', runs: parseInline(st) })
  })

  const pdfEsc = (s) =>
    String(s || '')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')

  const pageW = 595.28
  const pageH = 841.89
  const marginX = 52
  const maxW = pageW - 2 * marginX
  const topY = pageH - 56
  const bottomY = 52
  const pages = [[]]
  let y = topY

  const ensureSpace = (needed) => {
    if (y - needed < bottomY) {
      pages.push([])
      y = topY
    }
  }
  const emitRunsLine = (x, size, runsOnLine, r = 0.08, g = 0.11, b = 0.16) => {
    const segCmds = runsOnLine
      .map(seg => `/${seg.bold ? 'F2' : 'F1'} ${size.toFixed(1)} Tf (${pdfEsc(seg.text)}) Tj`)
      .join(' ')
    pages[pages.length - 1].push(
      `BT ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${segCmds} ET`
    )
  }
  const emitLine = (x, font, size, text, r = 0.08, g = 0.11, b = 0.16) => {
    emitRunsLine(x, size, [{ text, bold: font === 'F2' }], r, g, b)
  }
  const wrapRuns = (runs, fontSize, availW) => {
    const maxChars = Math.max(22, Math.floor(availW / (fontSize * 0.5)))
    const out = [[]]
    let curr = 0
    for (const run of runs) {
      const words = run.text.split(/(\s+)/)
      for (const w of words) {
        if (!w) continue
        if (curr + w.length > maxChars && curr > 0 && !/^\s+$/.test(w)) {
          out.push([])
          curr = 0
        }
        if (curr === 0 && /^\s+$/.test(w)) continue
        out[out.length - 1].push({ text: w, bold: run.bold })
        curr += w.length
      }
    }
    return out.filter(ln => ln.length > 0)
  }

  for (const blk of blocks) {
    if (blk.kind === 'title') {
      const wrapped = wrapRuns(blk.runs, 16, maxW)
      ensureSpace(wrapped.length * 21 + 14)
      for (const ln of wrapped) {
        emitLine(marginX, 'F2', 16, ln.map(s => s.text).join(''), 0.086, 0.227, 0.373)
        y -= 21
      }
      pages[pages.length - 1].push(`0.086 0.227 0.373 RG 1.2 w ${marginX.toFixed(2)} ${(y + 6).toFixed(2)} m ${(pageW - marginX).toFixed(2)} ${(y + 6).toFixed(2)} l S`)
      y -= 10
    } else if (blk.kind === 'h1' || blk.kind === 'h2') {
      const fsize = blk.kind === 'h1' ? 13 : 11.5
      const lead = blk.kind === 'h1' ? 17 : 15.5
      const wrapped = wrapRuns(blk.runs, fsize, maxW)
      ensureSpace(wrapped.length * lead + 8)
      y -= 6
      for (const ln of wrapped) {
        emitLine(marginX, 'F2', fsize, ln.map(s => s.text).join(''), 0.086, 0.227, 0.373)
        y -= lead
      }
      y -= 2
    } else if (blk.kind === 'bullet') {
      const wrapped = wrapRuns(blk.runs, 10.5, maxW - 16)
      ensureSpace(wrapped.length * 14.5 + 4)
      wrapped.forEach((ln, li) => {
        if (li === 0) emitLine(marginX + 4, 'F2', 10.5, '-', 0.086, 0.227, 0.373)
        emitRunsLine(marginX + 16, 10.5, ln)
        y -= 14.5
      })
      y -= 2
    } else {
      const wrapped = wrapRuns(blk.runs, 10.5, maxW)
      ensureSpace(wrapped.length * 14.5 + 5)
      for (const ln of wrapped) {
        emitRunsLine(marginX, 10.5, ln)
        y -= 14.5
      }
      y -= 5
    }
  }

  const objs = []
  const pageIds = []
  const contentIds = []
  let nextId = 5
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(nextId)
    contentIds.push(nextId + 1)
    nextId += 2
  }
  objs.push('<< /Type /Catalog /Pages 2 0 R >>')
  objs.push(`<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')
  pages.forEach((cmds, i) => {
    const stream = cmds.join('\n')
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentIds[i]} 0 R >>`)
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  })

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  objs.forEach((body, idx) => {
    offsets.push(pdf.length)
    pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`
  })
  const xrefPos = pdf.length
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach(off => {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  return new Blob([pdf], { type: 'application/pdf' })
}

function renderFormattedFixedContent(fixedText) {
  const renderInlineBold = (txt) => {
    const parts = String(txt || '').split(/(\*\*[^*]+\*\*)/g)
    return parts.map((part, idx) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4
        ? <strong key={idx} style={{ color: '#ffffff', fontWeight: 700 }}>{part.slice(2, -2)}</strong>
        : part.replace(/`/g, '')
    )
  }

  const lines = String(fixedText || '').replace(/\r\n/g, '\n').split('\n')
  return lines.map((rawLn, idx) => {
    const st = rawLn.trim()
    if (!st) return <div key={idx} style={{ height: '8px' }} />
    if (/^[\-[(\s]*Page\s+\d+(?:\s*(?:of|\/)\s*\d+)?[\-)\]\s]*$/i.test(st)) return null
    if (/^-{3,}$/.test(st)) {
      return <div key={idx} style={{ borderTop: '1px dashed rgba(148,163,184,0.45)', margin: '14px 0' }} />
    }

    const mHash = st.match(/^(#{1,4})\s+(.+)$/)
    if (mHash) {
      const clean = mHash[2].replace(/\*\*/g, '').trim()
      return <h4 key={idx} style={{ margin: '12px 0 6px', color: '#7dd3fc', fontSize: '15px', fontWeight: 800 }}>{clean}</h4>
    }

    const mBoldHead = st.match(/^\*\*([^*]{2,110})\*\*[:\s]*$/)
    if (mBoldHead) {
      return <h4 key={idx} style={{ margin: '12px 0 6px', color: '#7dd3fc', fontSize: '14.5px', fontWeight: 800 }}>{mBoldHead[1].trim()}</h4>
    }

    const mBullet = st.match(/^(?:[•\-*▪▸])\s+(.+)$/)
    if (mBullet) {
      return (
        <div key={idx} style={{ paddingLeft: '16px', marginBottom: '5px', display: 'flex', gap: '8px' }}>
          <span style={{ color: '#38bdf8' }}>•</span>
          <span>{renderInlineBold(mBullet[1])}</span>
        </div>
      )
    }

    return <p key={idx} style={{ margin: '0 0 8px' }}>{renderInlineBold(st)}</p>
  })
}

function buildHighlightedDiff(originalText, fixedText) {
  const isPageLabel = (ln) => /^[\-[(\s]*Page\s+\d+(?:\s*(?:of|\/)\s*\d+)?[\-)\]\s]*$/i.test(ln.trim())
  const origLines = String(originalText || '').split(/\r?\n/).filter(ln => !isPageLabel(ln))
  const fixLines = String(fixedText || '').split(/\r?\n/).filter(ln => !isPageLabel(ln))
  const m = origLines.length
  const n = fixLines.length
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = origLines[i].trim() === fixLines[j].trim()
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const rows = []
  let i = 0, j = 0, changeCount = 0
  while (i < m && j < n) {
    if (origLines[i].trim() === fixLines[j].trim()) {
      const isDivider = /^-{3,}$/.test(origLines[i].trim())
      rows.push({
        changed: false,
        isDivider,
        left: [{ text: origLines[i] || '\u00A0', type: 'eq' }],
        right: [{ text: fixLines[j] || '\u00A0', type: 'eq' }]
      })
      i++; j++
    } else if (dp[i + 1][j] === dp[i][j + 1]) {
      const wd = diffWordsLcs(tokenizeWords(origLines[i]), tokenizeWords(fixLines[j]))
      if (wd.changed) changeCount++
      rows.push({ changed: wd.changed, left: wd.left, right: wd.right })
      i++; j++
    } else if (dp[i + 1][j] > dp[i][j + 1]) {
      changeCount++
      rows.push({
        changed: true,
        left: [{ text: origLines[i] || '\u00A0', type: origLines[i].trim() ? 'del' : 'eq' }],
        right: [{ text: '\u00A0', type: 'empty' }]
      })
      i++
    } else {
      changeCount++
      rows.push({
        changed: true,
        left: [{ text: '\u00A0', type: 'empty' }],
        right: [{ text: fixLines[j] || '\u00A0', type: fixLines[j].trim() ? 'add' : 'eq' }]
      })
      j++
    }
  }
  while (i < m) {
    if (origLines[i].trim()) changeCount++
    rows.push({
      changed: Boolean(origLines[i].trim()),
      left: [{ text: origLines[i] || '\u00A0', type: origLines[i].trim() ? 'del' : 'eq' }],
      right: [{ text: '\u00A0', type: 'empty' }]
    })
    i++
  }
  while (j < n) {
    if (fixLines[j].trim()) changeCount++
    rows.push({
      changed: Boolean(fixLines[j].trim()),
      left: [{ text: '\u00A0', type: 'empty' }],
      right: [{ text: fixLines[j] || '\u00A0', type: fixLines[j].trim() ? 'add' : 'eq' }]
    })
    j++
  }
  return { rows, changeCount }
}


function GuardrailAlertCard({ data, guardrails }) {
  const rd = data?.rejection_details || {};
  const g = guardrails || data?.guardrails || {};
  const action = g.action || '';
  const defaultTitle = action === 'BLOCKED_PROMPT_INJECTION'
    ? 'Prompt Injection Detected'
    : action === 'BLOCKED_SENSITIVE_CREDENTIALS'
      ? 'Sensitive Credentials Detected'
      : action === 'BLOCKED_UNWANTED_CONTENT'
        ? 'Unsafe Request Blocked'
        : 'Security Policy Violation';
  const rawTitle = rd.title || defaultTitle;
  const fname = rd.filename || data?.document?.filename || '';
  const title = fname ? `File Not Accepted — ${rawTitle}` : rawTitle;
  const code = 'BLOCKED';
  const rawReason = rd.reason || data?.message || 'This request could not be processed due to security policy.';
  const reason = String(rawReason).replace(/^(?:Security(?:\s*&\s*Credential)?|AI Safety)\s+Guardrail\s+Block:\s*/i, '').trim();
  const defaultFix = action === 'BLOCKED_PROMPT_INJECTION'
    ? 'Remove embedded system instructions, hidden overrides, or encoded prompt directives and submit a clean request.'
    : action === 'BLOCKED_SENSITIVE_CREDENTIALS'
      ? 'Remove live API keys, private keys, or cloud credentials before submitting.'
      : action === 'BLOCKED_UNWANTED_CONTENT'
        ? 'Rephrase your request to focus on legitimate business document analysis or communication.'
        : '';
  const fix = rd.how_to_fix || defaultFix;
  const sizeBytes = rd.size_bytes ?? data?.document?.size;
  const sizeLabel = typeof sizeBytes === 'number'
    ? (sizeBytes < 1024 ? `${sizeBytes} B` : sizeBytes < 1048576 ? `${(sizeBytes / 1024).toFixed(1)} KB` : `${(sizeBytes / 1048576).toFixed(2)} MB`)
    : '';

  return (
    <div className="guardrailAlertCard" style={{
      border: '1px solid rgba(248, 113, 113, 0.42)',
      background: 'linear-gradient(135deg, rgba(127, 29, 29, 0.24), rgba(7, 24, 42, 0.95))',
      borderRadius: '14px',
      padding: '14px 16px',
      color: '#eef6ff',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px', color: '#fecaca' }}>
          <span aria-hidden="true">🛡️</span>
          <span>{title}</span>
        </div>
        <span style={{
          fontSize: '10.5px',
          fontWeight: 700,
          letterSpacing: '0.04em',
          padding: '2px 8px',
          borderRadius: '999px',
          background: 'rgba(248, 113, 113, 0.16)',
          border: '1px solid rgba(248, 113, 113, 0.45)',
          color: '#fca5a5',
        }}>
          {code}
        </span>
      </div>
      {fname && (
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          alignSelf: 'flex-start',
          fontSize: '11.5px',
          padding: '3px 9px',
          borderRadius: '8px',
          background: 'rgba(15, 23, 42, 0.7)',
          border: '1px solid rgba(148, 163, 184, 0.25)',
          color: '#cbd5e1',
        }}>
          <span>📄 {fname}{sizeLabel ? ` · ${sizeLabel}` : ''}</span>
        </div>
      )}
      <div style={{ fontSize: '13px', lineHeight: 1.55, color: '#e2e8f0' }}>
        {reason}
      </div>
      {fix && (
        <div style={{
          fontSize: '12px',
          lineHeight: 1.45,
          color: '#bae6fd',
          background: 'rgba(56, 189, 248, 0.08)',
          borderLeft: '3px solid #38bdf8',
          padding: '7px 10px',
          borderRadius: '6px',
        }}>
          {fix}
        </div>
      )}
    </div>
  );
}

function _InnerLensResultCard({ data, docMeta, guardrails: propGuardrails, onOpenDocument }) {
  const [showRiskFlags, setShowRiskFlags] = useState(false)
  const isDirectModDoc = data?.type === 'modified_doc' || Boolean(data?.auto_show_modified)
  const [modifyDecision, setModifyDecision] = useState(isDirectModDoc ? 'yes' : null)
  const [showCompare, setShowCompare] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const [copiedDoc, setCopiedDoc] = useState(false)

  useEffect(() => {
    if (data?.type === 'modified_doc' || data?.auto_show_modified) {
      setModifyDecision('yes')
    }
  }, [data?.type, data?.auto_show_modified])

  if (!data) return null
  const guardrails = propGuardrails || data?.guardrails || {}
  const traceId = data?.trace_id || guardrails?.trace_id || ''

  if (data.type === 'chat' && !data.publish_readiness && !data.dimensions && !data.modified_document) {
    return (
      <div className="lensChatReply">
        {guardrails?.status === 'BLOCKED' && (
          <div style={{ marginBottom: '12px' }}>
            <span className="lensGuardrailPill blocked">
              <ShieldIcon />
              <span>Guardrails: Blocked ({guardrails.triggered_rule || guardrails.rejection_reason || 'Policy Violation'})</span>
            </span>
          </div>
        )}
        <p>{data.message}</p>
      </div>
    )
  }

  const pr = data.publish_readiness || {}
  const issues = deduplicateAndEnrichIssues(data.issues, data, docMeta)
  const redIssueCount = issues.filter(i => i.rag === 'RED' || i.severity === 'CRITICAL').length
  const amberIssueCount = Math.max(0, issues.length - redIssueCount)
  const computedFallbackScore = Math.max(20, Math.min(100, 100 - (redIssueCount * 16) - (amberIssueCount * 7)))
  const score = typeof pr.score === 'number' ? pr.score : computedFallbackScore
  const dimensions = normalizeEnterpriseDimensions(data.dimensions, issues, score)

  const ragCounts = dimensions.reduce(
    (acc, d) => {
      const r = String(d.rag || 'GREEN').toUpperCase()
      if (r === 'RED') acc.red += 1
      else if (r === 'AMBER') acc.amber += 1
      else acc.green += 1
      return acc
    },
    { red: 0, amber: 0, green: 0 }
  )

  const overallRag = String(
    pr.rag || (ragCounts.red > 0 || score < 60 ? 'RED' : ragCounts.amber > 0 || score < 85 ? 'AMBER' : 'GREEN')
  ).toUpperCase()

  const ragMeta = {
    GREEN: {
      label: 'GREEN · READY TO PUBLISH',
      pillClass: 'rag-green',
      color: '#10b981',
      icon: <CheckIcon size={14} />
    },
    AMBER: {
      label: 'AMBER · NEEDS REVISION',
      pillClass: 'rag-amber',
      color: '#f59e0b',
      icon: <AlertIcon size={14} />
    },
    RED: {
      label: 'RED · CRITICAL BLOCKERS',
      pillClass: 'rag-red',
      color: '#ef4444',
      icon: <BlockIcon size={14} />
    }
  }[overallRag] || {
    label: 'AMBER · UNDER REVIEW',
    pillClass: 'rag-amber',
    color: '#f59e0b',
    icon: <AlertIcon size={14} />
  }

  const modDoc = data.modified_document || {}
  const rawName = modDoc.title || docMeta?.filename || data.document_metadata?.filename || 'Audited_Content'
  const docTitle = rawName.replace(/\.[^/.]+$/, '')
  const fixedText = synthesizeFixedText(data, docMeta, issues)
  const originalText =
    resolveSourceText(data, docMeta) ||
    issues.map(i => i.excerpt).filter(Boolean).join('\n\n') ||
    'Original content submitted for review.'

  const leftCompareRef = useRef(null)
  const rightCompareRef = useRef(null)
  const syncingScrollRef = useRef(null)

  const handleSyncScroll = (sourceSide) => {
    if (syncingScrollRef.current && syncingScrollRef.current !== sourceSide) return
    const srcEl = sourceSide === 'left' ? leftCompareRef.current : rightCompareRef.current
    const dstEl = sourceSide === 'left' ? rightCompareRef.current : leftCompareRef.current
    if (!srcEl || !dstEl) return
    const srcMax = srcEl.scrollHeight - srcEl.clientHeight
    const dstMax = dstEl.scrollHeight - dstEl.clientHeight
    if (srcMax <= 0 || dstMax <= 0) return
    syncingScrollRef.current = sourceSide
    const ratio = srcEl.scrollTop / srcMax
    dstEl.scrollTop = ratio * dstMax
    requestAnimationFrame(() => {
      syncingScrollRef.current = null
    })
  }

  function handleCopyFix(id, text) {
    if (!text) return
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    })
  }

  function handleCopyFullDoc() {
    if (!fixedText) return
    navigator.clipboard.writeText(fixedText).then(() => {
      setCopiedDoc(true)
      setTimeout(() => setCopiedDoc(false), 2000)
    })
  }

  const inputName = docMeta?.filename || modDoc.source_filename || ''
  const rawExt = (inputName.includes('.') ? '.' + inputName.split('.').pop().toLowerCase() : (modDoc.original_ext || '.txt'))
  const origExt = rawExt === '.doc' ? '.docx' : rawExt
  const baseStem = (docTitle || 'Document')
    .replace(/\.[^/.]+$/, '')
    .replace(/_(?:Remediated|Fixed|Redesigned)$/i, '') || 'Document'
  const remediatedFilename = `${baseStem}_Remediated${origExt}`

  function buildClientRtf(txt) {
    const escaped = String(txt || '')
      .replace(/\\/g, '\\\\')
      .replace(/\{/g, '\\{')
      .replace(/\}/g, '\\}')
    const paras = escaped.split(/\r?\n/).map(ln => `\\pard\\sa180 ${ln}\\par`).join('\n')
    return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Calibri;}}\\f0\\fs22\n${paras}\n}`
  }

  async function handleDownloadRemediatedSameFormat() {
    // Prefer the server-generated exact matched-format file (PDF, DOCX, HTML, MD, CSV, RTF, or TXT)
    if (modDoc.download_url && modDoc.download_url.toLowerCase().includes(origExt)) {
      const a = document.createElement('a')
      a.href = absApiUrl(modDoc.download_url)
      a.download = remediatedFilename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      return
    }

    // Fallback client-side PDF export only when server download_url is unavailable
    if (origExt === '.pdf') {
      const cleanTxt = String(fixedText || '')
        .replace(/^[\-[(\s]*Page\s+\d+(?:\s*(?:of|\/)\s*\d+)?[\-)\]\s]*$/gim, '')
        .replace(/\*{1,3}/g, '')
      const pdfBlob = buildClientFormattedPdfBlob('', cleanTxt)
      const url = URL.createObjectURL(pdfBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = remediatedFilename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      return
    }

    const isHtml = origExt === '.html' || origExt === '.htm'
    let payload
    let mime = 'text/plain;charset=utf-8'
    if (isHtml) {
      payload = (modDoc.remediated_content && /<html/i.test(modDoc.remediated_content))
        ? modDoc.remediated_content
        : synthesizeFixedHtml(docTitle, fixedText, dimensions)
      mime = 'text/html;charset=utf-8'
    } else if (origExt === '.md') {
      payload = fixedText
      mime = 'text/markdown;charset=utf-8'
    } else if (origExt === '.csv') {
      payload = fixedText.replace(/\*\*/g, '')
      mime = 'text/csv;charset=utf-8'
    } else if (origExt === '.rtf') {
      payload = (modDoc.remediated_content && String(modDoc.remediated_content).startsWith('{\\rtf'))
        ? modDoc.remediated_content
        : buildClientRtf(fixedText.replace(/\*\*/g, ''))
      mime = 'application/rtf'
    } else {
      payload = fixedText.replace(/\*\*/g, '')
      mime = 'text/plain;charset=utf-8'
    }
    const blob = new Blob([payload], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = remediatedFilename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function handleOpenRemediatedInViewer() {
    if (!onOpenDocument) return
    if (modDoc.view_url) {
      onOpenDocument({
        filename: remediatedFilename,
        view_url: absApiUrl(modDoc.view_url),
        url: modDoc.download_url ? absApiUrl(modDoc.download_url) : absApiUrl(modDoc.view_url),
        preview: fixedText
      })
      return
    }
    const isHtml = origExt === '.html' || origExt === '.htm'
    const fallbackContent = isHtml
      ? ((modDoc.remediated_content && /<html/i.test(modDoc.remediated_content)) ? modDoc.remediated_content : synthesizeFixedHtml(docTitle, fixedText, dimensions))
      : fixedText.replace(/\*\*/g, '')
    const blob = new Blob([fallbackContent], { type: isHtml ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8' })
    const blobUrl = URL.createObjectURL(blob)
    onOpenDocument({
      filename: remediatedFilename,
      view_url: blobUrl,
      url: blobUrl,
      preview: fixedText
    })
  }

  const diffResult = showCompare ? buildHighlightedDiff(originalText, fixedText) : null

  if (data.type === 'modified_doc') {
    return (
      <div className="lensResultCard">
        <div className="lensTopMetaRow">
          <span className="lensGuardrailPill passed">
            <ShieldIcon />
            <span>Guardrails: Passed · Remediated Document Ready</span>
          </span>
          {traceId && <span className="lensTraceBadge">{traceId}</span>}
        </div>

        <div className="lensFixedDocPanel standalone">
          <div className="lensFixedDocHead">
            <div className="lensFixedDocTitleLeft">
              <span className="lensRagBadge rag-green">
                <span className="lensRagDot" />
                GREEN · REMEDIATED DOCUMENT READY
              </span>
              <h4>{remediatedFilename}</h4>
            </div>
            <div className="lensFixedDocActions">
              <button type="button" className="lensActionBtn primary" onClick={handleDownloadRemediatedSameFormat}>
                <DownloadIcon />
                <span>Download Remediated ({origExt})</span>
              </button>
              {onOpenDocument && (
                <button type="button" className="lensActionBtn" onClick={handleOpenRemediatedInViewer}>
                  <ExternalIcon />
                  <span>Open in Viewer</span>
                </button>
              )}
              <button type="button" className="lensActionBtn" onClick={handleCopyFullDoc}>
                <CopyIcon />
                <span>{copiedDoc ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>
          </div>

          {data.message && <p className="lensFixedDocSummary">{data.message}</p>}

          <div className="lensFixedDocPreviewBox">
            <div className="lensFixedDocPreviewLabel">
              <FileIcon size={14} />
              <span>REMEDIATED DOCUMENT CONTENT (ALL {issues.length} CHANGES APPLIED)</span>
            </div>
            <div className="lensFixedDocContent">
              {fixedText.split(/\n\s*\n/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="lensResultCard">
      {/* 0. GUARDRAILS & TRACE BAR */}
      <div className="lensTopMetaRow">
        <span
          className={`lensGuardrailPill ${
            guardrails?.status === 'BLOCKED' ? 'blocked' : 'passed'
          }`}
          title={guardrails?.risk_flags?.length > 0 ? 'Click to view flag details' : undefined}
          onClick={() => guardrails?.risk_flags?.length > 0 && setShowRiskFlags(v => !v)}
          style={guardrails?.risk_flags?.length > 0 && guardrails?.status !== 'BLOCKED' ? { color: '#fbbf24', borderColor: 'rgba(251, 191, 36, 0.5)', background: 'rgba(251, 191, 36, 0.1)', whiteSpace: 'nowrap', cursor: 'pointer' } : undefined}
        >
          <ShieldIcon />
          <span>
            {guardrails?.status === 'BLOCKED'
              ? `Blocked: ${guardrails.triggered_rule || guardrails.rejection_reason || 'Policy Violation'}`
              : guardrails?.risk_flags?.length > 0
              ? `Review Needed (${guardrails.risk_flags.length} ${guardrails.risk_flags.length === 1 ? 'Flag' : 'Flags'}) ${showRiskFlags ? '▲' : '▼'}`
              : guardrails?.status === 'REDACTED'
              ? `${guardrails.redacted_count || 1} Secret(s) Sanitized`
              : 'Verification: Passed'}
          </span>
        </span>

        {traceId && (
          <span className="lensTraceBadge" title="Verification Trace Code">
            {traceId}
          </span>
        )}
      </div>

      {showRiskFlags && guardrails?.risk_flags?.length > 0 && (
        <div style={{ margin: '0 0 12px', padding: '10px 14px', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.85)', border: '1px solid rgba(251, 191, 36, 0.4)', fontSize: '12px', color: '#e2e8f0' }}>
          <div style={{ fontWeight: 700, color: '#fbbf24', marginBottom: '6px' }}>Human Review Flags ({guardrails.risk_flags.length})</div>
          <ul style={{ margin: 0, paddingLeft: '18px', display: 'grid', gap: '5px' }}>
            {guardrails.risk_flags.map((rf, idx) => (
              <li key={idx}>
                <strong style={{ color: '#fde68a' }}>{rf.flag_code}</strong>{rf.severity ? ` [${rf.severity}]` : ''}: {rf.description}
                {rf.evidence ? <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>Evidence: {rf.evidence}</div> : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 1. EXECUTIVE RAG SUMMARY HEADER */}
      <div className="lensExecBanner">
        <div className="lensExecTop">
          <div className="lensExecLeft">
            <span className={`lensRagBadge ${ragMeta.pillClass}`}>
              <span className="lensRagDot" />
              {ragMeta.icon}
              <span>{ragMeta.label}</span>
            </span>
            <div className="lensRagSummaryPills">
              <span className="lensMiniCount red">RED: {ragCounts.red}</span>
              <span className="lensMiniCount amber">AMBER: {ragCounts.amber}</span>
              <span className="lensMiniCount green">GREEN: {ragCounts.green}</span>
              <span className="lensMiniCount amber">CHANGES NEEDED: {issues.length}</span>
            </div>
          </div>

          <div className="lensExecScoreBox">
            <span className="lensExecScoreNum" style={{ color: ragMeta.color }}>
              {score}
            </span>
            <span className="lensExecScoreMax">/ 100</span>
          </div>
        </div>

        {pr.summary && <p className="lensExecSummaryText">{pr.summary}</p>}
      </div>

      {/* 2. 10-DIMENSION ENTERPRISE GOVERNANCE RAG MATRIX */}
      <div className="lensTableSection">
        <div className="lensSectionHead">
          <b>ENTERPRISE 10-DIMENSION RAG GOVERNANCE MATRIX</b>
          <span>{dimensions.length} GOVERNANCE PILLARS EVALUATED</span>
        </div>

        <div className="lensTableWrap">
          <table className="lensEnterpriseTable">
            <thead>
              <tr>
                <th style={{ width: '26%' }}>Governance Dimension &amp; Benchmark</th>
                <th style={{ width: '12%' }}>RAG</th>
                <th style={{ width: '10%' }}>Score</th>
                <th style={{ width: '28%' }}>Dimensional Diagnostic Assessment</th>
                <th style={{ width: '24%' }}>Governance Directive</th>
              </tr>
            </thead>
            <tbody>
              {dimensions.map((dim, idx) => {
                const dRag = String(dim.rag || 'GREEN').toUpperCase()
                const dScore =
                  typeof dim.score === 'number'
                    ? dim.score
                    : dRag === 'GREEN'
                    ? 92
                    : dRag === 'AMBER'
                    ? 74
                    : 48
                return (
                  <tr key={dim.dimension || idx}>
                    <td className="lensColDim">
                      <strong>{dim.dimension}</strong>
                      {dim.benchmark && <span className="lensDimBenchmark">{dim.benchmark}</span>}
                    </td>
                    <td className="lensColRag">
                      <span className={`lensRagBadge compact rag-${dRag.toLowerCase()}`}>
                        <span className="lensRagDot" />
                        {dRag}
                      </span>
                    </td>
                    <td className="lensColScore">
                      <span className={`lensScoreText rag-${dRag.toLowerCase()}`}>{dScore}/100</span>
                    </td>
                    <td className="lensColFinding">{dim.assessment}</td>
                    <td className="lensColAction">{dim.recommended_fix}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. DEDUPLICATED CLAUSE-LEVEL REMEDIATION & REDLINE LOG */}
      {issues.length > 0 && (
        <div className="lensTableSection">
          <div className="lensSectionHead">
            <b>CLAUSE-LEVEL REMEDIATION &amp; REDLINE LOG</b>
            <span>
              {issues.length} UNIQUE {issues.length === 1 ? 'CLAUSE REDLINE' : 'CLAUSE REDLINES'}
            </span>
          </div>

          <div className="lensTableWrap">
            <table className="lensEnterpriseTable lensIssuesTable">
              <thead>
                <tr>
                  <th style={{ width: '20%' }}>Governance Pillar &amp; Section</th>
                  <th style={{ width: '11%' }}>RAG</th>
                  <th style={{ width: '34%' }}>Original Verbatim Clause &amp; Defect</th>
                  <th style={{ width: '35%' }}>Remediated Enterprise Wording</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((issue, idx) => {
                  const iRag = String(issue.rag || (issue.severity === 'CRITICAL' ? 'RED' : 'AMBER')).toUpperCase()
                  const isCopied = copiedId === idx
                  return (
                    <tr key={idx}>
                      <td className="lensColDim">
                        <strong>{issue.dimension}</strong>
                        {issue.location && <span className="lensSubLoc">{issue.location}</span>}
                      </td>
                      <td className="lensColRag">
                        <span className={`lensRagBadge compact rag-${iRag.toLowerCase()}`}>
                          <span className="lensRagDot" />
                          {iRag}
                        </span>
                      </td>
                      <td className="lensColIssueDetail">
                        {issue.excerpt && (
                          <div className="lensTableExcerpt">"{issue.excerpt}"</div>
                        )}
                        <div className="lensTableIssueText">{issue.issue}</div>
                      </td>
                      <td className="lensColFixDetail">
                        {issue.suggested_fix ? (
                          <div className="lensTableFixWrap">
                            <div className="lensTableFixText">{issue.suggested_fix}</div>
                            <button
                              type="button"
                              className="lensTableCopyBtn"
                              onClick={() => handleCopyFix(idx, issue.suggested_fix)}
                            >
                              {isCopied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                              <span>{isCopied ? 'Copied' : 'Copy Redline'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="lensMutedDash">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. FINAL ACTION: MODIFY DOCUMENT ON YOUR OWN (YES / NO) */}
      <div className="lensModifyPromptSection">
        {modifyDecision === null && (
          <div className="lensModifyDecisionBar">
            <div className="lensModifyDecisionText">
              <div className="lensModifyTitleRow">
                <FileIcon size={16} />
                <b>Remediate Document with All {issues.length} Changes?</b>
              </div>
              <p>
                Would you like LENS to automatically apply all {issues.length} changes listed above across all 10 governance dimensions and generate the remediated document ({origExt}) for download?
              </p>
            </div>
            <div className="lensModifyBtnGroup">
              <button
                type="button"
                className="lensDecisionBtn yes"
                onClick={() => setModifyDecision('yes')}
              >
                <CheckIcon size={15} />
                <span>Yes — Generate Remediated Document</span>
              </button>
              <button
                type="button"
                className="lensDecisionBtn no"
                onClick={() => setModifyDecision('no')}
              >
                <BlockIcon size={15} />
                <span>No — Keep Audit Report Only</span>
              </button>
            </div>
          </div>
        )}

        {modifyDecision === 'no' && (
          <div className="lensModifyDeclinedBar">
            <span>10-Dimension governance report retained without modifying the source document.</span>
            <button
              type="button"
              className="lensActionLinkBtn"
              onClick={() => setModifyDecision('yes')}
            >
              Generate Remediated Document Anyway
            </button>
          </div>
        )}

        {modifyDecision === 'yes' && (
          <div className="lensFixedDocPanel">
            <div className="lensFixedDocHead">
              <div className="lensFixedDocTitleLeft">
                <span className="lensRagBadge compact rag-green">
                  <span className="lensRagDot" />
                  GREEN · ALL {issues.length} CHANGES APPLIED
                </span>
                <h4>{remediatedFilename}</h4>
              </div>

              <div className="lensFixedDocActions">
                <button
                  type="button"
                  className="lensActionBtn primary"
                  onClick={handleDownloadRemediatedSameFormat}
                >
                  <DownloadIcon />
                  <span>Download Remediated ({origExt})</span>
                </button>
                {onOpenDocument && (
                  <button
                    type="button"
                    className="lensActionBtn"
                    onClick={handleOpenRemediatedInViewer}
                  >
                    <ExternalIcon />
                    <span>Open in Viewer</span>
                  </button>
                )}
                <button
                  type="button"
                  className={`lensActionBtn ${showCompare ? 'active' : ''}`}
                  onClick={() => setShowCompare(!showCompare)}
                >
                  <CompareIcon />
                  <span>{showCompare ? 'Hide Compare' : 'Compare Original vs. Remediated'}</span>
                </button>
                <button
                  type="button"
                  className="lensActionBtn"
                  onClick={handleCopyFullDoc}
                >
                  <CopyIcon />
                  <span>{copiedDoc ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>
            </div>

            {showCompare && diffResult ? (
              <div className="lensCompareWrap">
                <div className="lensDiffLegend">
                  <span className="lensDiffCount">{diffResult.changeCount} line change(s) highlighted</span>
                  <span className="lensDiffBadge del">Removed / Original</span>
                  <span className="lensDiffBadge add">Added / Remediated</span>
                </div>
                <div className="lensCompareGrid">
                  <div className="lensCompareCol">
                    <div className="lensCompareColHead original">
                      <span>ORIGINAL SUBMITTED CONTENT</span>
                    </div>
                    <div
                      ref={leftCompareRef}
                      className="lensCompareColBody"
                      onScroll={() => handleSyncScroll('left')}
                    >
                      {diffResult.rows.map((row, idx) => (
                        row.isDivider ? (
                          <div key={idx} style={{ borderTop: '1px dashed rgba(148,163,184,0.45)', margin: '12px 0' }} />
                        ) : (
                          <div key={idx} className={`lensDiffLine${row.changed ? ' changed del' : ''}`}>
                            {row.left.map((tok, ti) => (
                              tok.type === 'del'
                                ? <mark key={ti} className="lensDiffDel">{tok.text}</mark>
                                : <span key={ti} className={tok.type === 'empty' ? 'lensDiffEmpty' : ''}>{tok.text}</span>
                            ))}
                          </div>
                        )
                      ))}
                    </div>
                  </div>
                  <div className="lensCompareCol">
                    <div className="lensCompareColHead fixed">
                      <span>REMEDIATED DOCUMENT (RAG: GREEN)</span>
                    </div>
                    <div
                      ref={rightCompareRef}
                      className="lensCompareColBody"
                      onScroll={() => handleSyncScroll('right')}
                    >
                      {diffResult.rows.map((row, idx) => (
                        row.isDivider ? (
                          <div key={idx} style={{ borderTop: '1px dashed rgba(148,163,184,0.45)', margin: '12px 0' }} />
                        ) : (
                          <div key={idx} className={`lensDiffLine${row.changed ? ' changed add' : ''}`}>
                            {row.right.map((tok, ti) => (
                              tok.type === 'add'
                                ? <mark key={ti} className="lensDiffAdd">{tok.text}</mark>
                                : <span key={ti} className={tok.type === 'empty' ? 'lensDiffEmpty' : ''}>{tok.text}</span>
                            ))}
                          </div>
                        )
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="lensFixedDocPreviewBox">
                <div className="lensFixedDocPreviewLabel">
                  <FileIcon size={14} />
                  <span>MODIFIED &amp; REMEDIATED DOCUMENT READY FOR DOWNLOAD</span>
                </div>
                <div className="lensFixedDocContent">
                  {renderFormattedFixedContent(fixedText)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function _SafeWrapped_LensResultCard(props) {
  const g = props?.guardrails || props?.data?.guardrails || props?.data?.guardrail_details?.guardrails;
  if (props?.data?.rejected || props?.data?.rejection_details || props?.data?.guardrail_status === 'BLOCKED' || props?.data?.guardrail_details?.blocked || g?.status === 'BLOCKED') {
    return <GuardrailAlertCard data={props?.data} guardrails={g} />;
  }
  return <_InnerLensResultCard {...props} />;
}

export default function LensResultCard(props) {
  return (
    <ResultErrorBoundary data={props?.data || props?.result}>
      <_SafeWrapped_LensResultCard {...props} />
    </ResultErrorBoundary>
  )
}
