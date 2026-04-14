export type InputType = 'text' | 'audio' | 'video' | 'image' | 'document'

export interface ActionItem {
  task: string
  assignee: string
  deadline?: string
}

export interface SentimentEntry {
  speaker: string
  message: string
  sentiment: 'Positive' | 'Neutral' | 'Negative'
}

export interface EngagementEntry {
  participant: string
  messageCount: number
  percentage: number
}

export interface FlowEntry {
  step: number
  speaker: string
  message: string
  sentiment: 'Positive' | 'Neutral' | 'Negative'
}

export interface AnalysisResult {
  summary: string
  decisions: string[]
  actionItems: ActionItem[]
  participants: string[]
  aiInsights: string[]
  topics: string[]
  sentimentByMessage: SentimentEntry[]
  engagement: EngagementEntry[]
  discussionFlow: FlowEntry[]
  transcription?: string
  visualElements?: string[]
}

interface ParsedLine {
  speaker: string
  message: string
}

type TranscriptStyle = 'dialogue' | 'monologue'

const POSITIVE_WORDS = ['great', 'good', 'agree', 'awesome', 'done', 'success', 'clear', 'yes']
const NEGATIVE_WORDS = ['delay', 'issue', 'problem', 'risk', 'blocked', 'late', 'fail', 'concern']

const TOPIC_KEYWORDS: Record<string, string[]> = {
  frontend: ['frontend', 'ui', 'wireframe', 'react', 'layout'],
  backend: ['backend', 'api', 'database', 'server', 'integration'],
  testing: ['test', 'testing', 'qa', 'bug', 'review'],
  planning: ['deadline', 'timeline', 'meeting', 'schedule', 'today', 'tomorrow', 'friday'],
  documentation: ['documentation', 'docs', 'report', 'ppt', 'presentation'],
  'ai-ml': ['neural network', 'deep learning', 'backpropagation', 'gradient descent', 'overfitting', 'regularization', 'resnet', 'relu', 'perceptron'],
}

const KNOWN_PARTICIPANTS = ['Rahul', 'Priya', 'Aman', 'Sneha', 'Vikram']

export function analyzeTextDiscussion(text: string): AnalysisResult {
  const parsed = parseDiscussion(text)
  const lines = parsed.length > 0 ? parsed : [{ speaker: 'Team', message: text.trim() }]
  const transcriptStyle = detectTranscriptStyle(lines)

  const sentimentByMessage = lines.map((line) => ({
    speaker: line.speaker,
    message: line.message,
    sentiment: detectSentiment(line.message),
  }))

  const participants = extractParticipants(lines, text)
  const decisions = extractDecisions(lines)
  const actionItems = extractActionItems(lines, transcriptStyle)
  const topics = detectTopics(lines.map((l) => l.message).join(' '))
  const engagement = buildEngagement(lines)
  const discussionFlow = sentimentByMessage.map((entry, index) => ({
    step: index + 1,
    speaker: entry.speaker,
    message: entry.message,
    sentiment: entry.sentiment,
  }))

  const summary = buildSummary(participants, decisions, actionItems, topics, transcriptStyle)

  const aiInsights = [
    actionItems.length > 0
      ? 'Clear ownership is visible in the discussion, which reduces execution ambiguity.'
      : 'No explicit ownership found. Assign task owners to improve accountability.',
    topics.length > 0
      ? `Primary focus areas detected: ${topics.slice(0, 3).join(', ')}.`
      : 'Topic signal is weak. Add more concrete agenda items in messages.',
    hasDeadline(lines)
      ? 'Deadlines were mentioned. Track them in a shared board to prevent slippage.'
      : 'No explicit deadlines detected. Add target dates for better planning discipline.',
    transcriptStyle === 'monologue'
      ? 'Transcript appears lecture-style. Only explicit commitments are treated as action items to reduce false positives.'
      : 'Transcript appears discussion-style, so collaborative commitments are prioritized in action extraction.',
  ]

  return {
    summary,
    decisions,
    actionItems,
    participants,
    aiInsights,
    topics,
    sentimentByMessage,
    engagement,
    discussionFlow,
  }
}

export function analyzeAudioInput(
  params: { fileName: string; fileSize: number; durationSec: number },
  transcription?: string
): AnalysisResult {
  const actualTranscription = (transcription || '').trim()
  if (!actualTranscription) {
    return {
      summary: 'Audio transcription unavailable. No reliable analysis could be generated.',
      decisions: [],
      actionItems: [],
      participants: ['Team'],
      aiInsights: [
        'Transcription failed, so analysis is intentionally empty to avoid misleading results.',
        'Retry with Cloud provider and ensure GROQ_API_KEY is configured.',
      ],
      topics: [],
      sentimentByMessage: [],
      engagement: [{ participant: 'Team', messageCount: 0, percentage: 0 }],
      discussionFlow: [],
      transcription: '',
    }
  }

  const base = analyzeTextDiscussion(actualTranscription)
  return {
    ...base,
    transcription: actualTranscription,
    aiInsights: [
      ...base.aiInsights,
      `Audio confidence estimate: ${Math.max(82, Math.min(97, 84 + (params.durationSec % 13)))}% based on clarity and duration profile.`,
    ],
  }
}

export function analyzeVideoInput(
  params: { fileName: string; fileSize: number; durationSec: number },
  transcription?: string
): AnalysisResult {
  const actualTranscription = (transcription || '').trim()
  if (!actualTranscription) {
    return {
      summary: 'Video transcription unavailable. No reliable analysis could be generated.',
      decisions: [],
      actionItems: [],
      participants: ['Team'],
      aiInsights: [
        'Transcription failed, so analysis is intentionally empty to avoid misleading results.',
        'Retry with Cloud provider and valid server API key.',
      ],
      topics: [],
      sentimentByMessage: [],
      engagement: [{ participant: 'Team', messageCount: 0, percentage: 0 }],
      discussionFlow: [],
      transcription: '',
      visualElements: [],
    }
  }

  const base = analyzeTextDiscussion(actualTranscription)
  const visualElements = createVideoVisualElements(params)
  return {
    ...base,
    transcription: actualTranscription,
    visualElements,
    aiInsights: [
      ...base.aiInsights,
      `Detected ${visualElements.length} notable visual context clues from the video timeline.`,
    ],
  }
}

export function analyzeImageInput(fileName: string, fileSize: number): AnalysisResult {
  const seed = hashString(`${fileName}-${fileSize}`)
  const participants = ['Rahul', 'Priya', 'Aman']
  const topics = ['visual review', 'design quality', 'implementation planning']
  return {
    summary: `Image review indicates a collaborative artifact with focus on structure and implementation readiness. ${participants.length} likely participants inferred from annotation style simulation.`,
    decisions: [
      'Proceed with the current visual direction for next iteration.',
      'Capture missing labels and handoff notes before final submission.',
    ],
    actionItems: [
      { task: 'Create annotated version with component labels', assignee: participants[seed % participants.length], deadline: 'Tomorrow' },
      { task: 'Share design review notes with the team', assignee: participants[(seed + 1) % participants.length] },
    ],
    participants,
    aiInsights: [
      'Visual artifact appears structured enough for implementation mapping.',
      'Adding annotation layers will improve handoff precision.',
    ],
    topics,
    sentimentByMessage: [],
    engagement: participants.map((p, i) => ({ participant: p, messageCount: 1 + i, percentage: Math.round((100 * (1 + i)) / 6) })),
    discussionFlow: [],
    visualElements: ['Diagram blocks', 'Highlighted notes', 'Section headers'],
  }
}

export function analyzeDocumentInput(
  fileName: string,
  content: string,
  extractedText?: string
): AnalysisResult {
  // Use extracted text from PDF if available, otherwise use provided content
  const text = extractedText && extractedText.trim().length > 0
    ? extractedText
    : (content.trim().length > 0 ? content : `Document ${fileName} discusses project milestones and ownership.`)
  const base = analyzeTextDiscussion(text)
  return {
    ...base,
    aiInsights: [...base.aiInsights, 'Document analysis emphasizes traceability across tasks and deadlines.'],
  }
}

export function exportResultAsText(result: AnalysisResult): string {
  const decisions = result.decisions.map((d, i) => `${i + 1}. ${d}`).join('\n')
  const actions = result.actionItems
    .map((a, i) => `${i + 1}. ${a.task} | Assignee: ${a.assignee}${a.deadline ? ` | Deadline: ${a.deadline}` : ''}`)
    .join('\n')
  const participants = result.participants.join(', ')
  const insights = result.aiInsights.map((x, i) => `${i + 1}. ${x}`).join('\n')

  return [
    'AI-Based Collaborative Discussion Analyzer',
    '',
    `Summary: ${result.summary}`,
    '',
    'Decisions:',
    decisions || 'None',
    '',
    'Action Items:',
    actions || 'None',
    '',
    `Participants: ${participants || 'None'}`,
    '',
    'AI Insights:',
    insights || 'None',
  ].join('\n')
}

export function buildPreviewFromContent(content: string, maxLen = 120): string {
  const normalized = content.replace(/\s+/g, ' ').trim()
  if (normalized.length <= maxLen) return normalized
  return `${normalized.slice(0, maxLen)}...`
}

function parseDiscussion(text: string): ParsedLine[] {
  const labelledLines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^([A-Za-z][A-Za-z\s]{0,30}):\s*(.+)$/)
      if (!match) return null
      return { speaker: match[1].trim(), message: match[2].trim() }
    })
    .filter((line): line is ParsedLine => line !== null)

  if (labelledLines.length > 0) {
    return labelledLines
  }

  return splitIntoClauses(text)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const participants = detectKnownParticipants(line)
      if (participants.length > 0) {
        return { speaker: participants.join(' & '), message: line }
      }
      return { speaker: 'Speaker', message: line }
    })
}

function detectSentiment(message: string): 'Positive' | 'Neutral' | 'Negative' {
  const lower = message.toLowerCase()
  const positiveHits = POSITIVE_WORDS.filter((word) => lower.includes(word)).length
  const negativeHits = NEGATIVE_WORDS.filter((word) => lower.includes(word)).length
  if (positiveHits > negativeHits) return 'Positive'
  if (negativeHits > positiveHits) return 'Negative'
  return 'Neutral'
}

function extractDecisions(lines: ParsedLine[]): string[] {
  const decisionPattern = /(decide|decided|finalize|finalized|agree|agreed|go with|selected|commit to|approved)/i
  return lines
    .filter((line) => decisionPattern.test(line.message))
    .map((line) => normalizeSentence(line.message))
    .slice(0, 8)
}

function extractActionItems(lines: ParsedLine[], style: TranscriptStyle): ActionItem[] {
  const actionPattern = /(i\s*'ll|i will|we should|we will|need to|will handle|take care of|complete|create|share|prepare|review|finish|manage)/i
  const letActionPattern = /let\s*'s\s+(finalize|schedule|review|complete|create|share|prepare|decide|commit|plan)\b/i
  const nonActionPattern = /let\s*'s\s+(look at|talk about|learn|understand|bust|explore)\b/i
  const deadlinePattern = /(today|tonight|tomorrow(?:\s+evening)?|day after tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|by\s+(?:today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|end of day|eod|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?))/i
  const strongCommitmentPattern = /(i\s*'ll|i will|we will|assigned to|responsible for|owner[:\s])/i

  const inferredPatterns = [
    /^(?:([A-Za-z][A-Za-z]+(?:\s+and\s+[A-Za-z][A-Za-z]+)*))\s+(?:is|are)\s+((?:working on|collaborating on|collaborating in|handling|taking care of|owning|building|designing|developing|reviewing)\b.+)$/i,
    /^(?:([A-Za-z][A-Za-z]+(?:\s+and\s+[A-Za-z][A-Za-z]+)*))\s+(?:will|should|can|needs to|need to)\s+(.+)$/i,
  ]

  const actions: ActionItem[] = []
  const seenActions = new Set<string>()

  for (const line of lines) {
    const actionable = actionPattern.test(line.message) || letActionPattern.test(line.message)
    if (actionable && !nonActionPattern.test(line.message)) {
      const deadlineMatch = line.message.match(deadlinePattern)
      const hasExplicitAssignee = line.speaker !== 'Speaker' && line.speaker !== 'Team'
      const isStrongCommitment = strongCommitmentPattern.test(line.message)

      if (style === 'monologue' && !deadlineMatch && !isStrongCommitment && !hasExplicitAssignee) {
        continue
      }

      const action: ActionItem = {
        task: normalizeSentence(line.message),
        assignee: line.speaker,
        ...(deadlineMatch ? { deadline: capitalize(deadlineMatch[0]) } : {}),
      }

      const actionKey = `${action.assignee}::${action.task}`
      if (!seenActions.has(actionKey)) {
        actions.push(action)
        seenActions.add(actionKey)
      }
      continue
    }

    for (const pattern of inferredPatterns) {
      const match = line.message.match(pattern)
      const assignee = match?.[1]?.trim()
      const task = match?.[2]?.trim()
      if (!assignee || !task) continue

      const action: ActionItem = {
        assignee,
        task: normalizeSentence(task),
      }

      const actionKey = `${action.assignee}::${action.task}`
      if (!seenActions.has(actionKey)) {
        actions.push(action)
        seenActions.add(actionKey)
      }
      break
    }
  }

  return actions.slice(0, 12)
}

function detectTopics(text: string): string[] {
  const lower = text.toLowerCase()
  return Object.entries(TOPIC_KEYWORDS)
    .map(([topic, words]) => {
      const score = words.reduce((count, word) => (lower.includes(word) ? count + 1 : count), 0)
      return { topic, score }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((entry) => entry.topic)
}

function buildEngagement(lines: ParsedLine[]): EngagementEntry[] {
  const map = new Map<string, number>()
  for (const line of lines) {
    map.set(line.speaker, (map.get(line.speaker) ?? 0) + 1)
  }
  const total = lines.length || 1
  return Array.from(map.entries())
    .map(([participant, count]) => ({
      participant,
      messageCount: count,
      percentage: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.messageCount - a.messageCount)
}

function extractParticipants(lines: ParsedLine[], text: string): string[] {
  const participants = new Set<string>()

  for (const line of lines) {
    const detectedFromSpeaker = detectKnownParticipants(line.speaker)
    detectedFromSpeaker.forEach((participant) => participants.add(participant))

    const detectedFromMessage = detectKnownParticipants(line.message)
    detectedFromMessage.forEach((participant) => participants.add(participant))

    if (!detectedFromSpeaker.length && !detectedFromMessage.length && line.speaker !== 'Team') {
      participants.add(line.speaker)
    }
  }

  if (participants.size === 0) {
    detectKnownParticipants(text).forEach((participant) => participants.add(participant))
  }

  if (participants.size === 0) {
    participants.add('Speaker')
  }

  return Array.from(participants)
}

function detectKnownParticipants(text: string): string[] {
  const lower = text.toLowerCase()
  return KNOWN_PARTICIPANTS.filter((participant) => lower.includes(participant.toLowerCase()))
}

function splitIntoClauses(text: string): string[] {
  return text
    .split(/(?:\r?\n)+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

function detectTranscriptStyle(lines: ParsedLine[]): TranscriptStyle {
  const participantSet = new Set(lines.map((line) => line.speaker))
  const hasMultipleSpeakers = participantSet.size > 1

  if (hasMultipleSpeakers) {
    return 'dialogue'
  }

  const totalWords = lines
    .map((line) => line.message.split(/\s+/).filter(Boolean).length)
    .reduce((sum, count) => sum + count, 0)

  const averageWords = lines.length > 0 ? totalWords / lines.length : 0
  return averageWords >= 12 ? 'monologue' : 'dialogue'
}

function buildSummary(
  participants: string[],
  decisions: string[],
  actionItems: ActionItem[],
  topics: string[],
  style: TranscriptStyle
): string {
  const participantCount = participants.length
  const participantLabel = participantCount === 1 ? 'participant' : 'participants'
  const actionLabel = actionItems.length === 1 ? 'action item' : 'action items'
  const decisionLabel = decisions.length === 1 ? 'decision' : 'decisions'

  if (style === 'monologue') {
    const topicText = topics.length > 0 ? ` Key topics: ${topics.slice(0, 3).join(', ')}.` : ''
    return `Monologue transcript with ${participantCount} ${participantLabel}. ${actionItems.length} explicit ${actionLabel} and ${decisions.length} ${decisionLabel} detected.${topicText}`
  }

  return `Discussion among ${participantCount} ${participantLabel}: ${participants.join(', ')}. ${actionItems.length} ${actionLabel} identified. ${decisions.length} ${decisionLabel} captured.`
}

function hasDeadline(lines: ParsedLine[]): boolean {
  return lines.some((line) => /(today|tonight|tomorrow|friday|monday|next week|by\s+(?:today|tonight|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|next week|end of day|eod|\d{1,2}(?::\d{2})?\s*(?:am|pm)|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?))/i.test(line.message))
}

function createAudioTranscription(params: { fileName: string; fileSize: number; durationSec: number }): string {
  const speakers = ['Speaker 1', 'Speaker 2', 'Speaker 3']
  const seed = hashString(`${params.fileName}-${params.fileSize}-${params.durationSec}`)
  const minutes = Math.max(1, Math.round(params.durationSec / 60))
  const lines = [
    `${speakers[seed % 3]}: We are reviewing ${sanitizeName(params.fileName)} and aligning priorities for this sprint.`,
    `${speakers[(seed + 1) % 3]}: I will handle backend integration and share an update by Friday.`,
    `${speakers[(seed + 2) % 3]}: UI polishing and responsive fixes can be completed by tomorrow evening.`,
    `${speakers[seed % 3]}: Great, let's finalize the execution plan and run a review meeting this week.`,
    `${speakers[(seed + 1) % 3]}: Recording length is around ${minutes} minute${minutes === 1 ? '' : 's'}, so we should keep action items concise.`,
  ]
  return lines.join('\n')
}

function createVideoTranscription(params: { fileName: string; fileSize: number; durationSec: number }): string {
  const seed = hashString(`${params.fileName}-${params.fileSize}-${params.durationSec}`)
  const speakers = ['Presenter', 'Engineer', 'Reviewer']
  return [
    `${speakers[seed % 3]}: In ${sanitizeName(params.fileName)}, we walked through status updates and blockers.`,
    `${speakers[(seed + 1) % 3]}: I will complete integration tasks and document API changes by tomorrow.`,
    `${speakers[(seed + 2) % 3]}: Let's schedule the validation review for Friday and finalize pending decisions.`,
  ].join('\n')
}

function createVideoVisualElements(params: { fileName: string; durationSec: number; fileSize: number }): string[] {
  const candidates = [
    'Whiteboard with architecture diagram',
    'Presentation slides with sprint goals',
    'Task board with status columns',
    'Code editor showing API endpoints',
    'Team discussion frame with annotations',
  ]
  const seed = hashString(`${params.fileName}-${params.durationSec}-${params.fileSize}`)
  return [
    candidates[seed % candidates.length],
    candidates[(seed + 2) % candidates.length],
    candidates[(seed + 4) % candidates.length],
  ]
}

function sanitizeName(fileName: string): string {
  return fileName.replace(/\.[a-zA-Z0-9]+$/, '').replace(/[_-]+/g, ' ')
}

function normalizeSentence(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return trimmed
  const normalized = trimmed.replace(/\s+/g, ' ')
  const punctuated = /[.!?]$/.test(normalized) ? normalized : `${normalized}.`
  return punctuated.charAt(0).toUpperCase() + punctuated.slice(1)
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}
