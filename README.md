# DiscussionAI: Collaborative Discussion Analyzer

DiscussionAI is a multi-modal analysis application that converts conversation inputs into structured outcomes: summary, decisions, action items, participants, engagement, sentiment, and topic signals.

The project is designed for practical team use where discussions arrive as text, audio, video, and documents. It emphasizes transparent processing and deterministic outputs while supporting cloud transcription for better audio quality.

## What The Project Solves

Team discussions often contain high-value decisions and commitments, but they are difficult to track after the meeting. This project addresses that by:

- Converting non-text inputs into text (transcription and extraction)
- Structuring noisy discussion content into actionable fields
- Preserving explainability with rule-based extraction logic
- Giving users a single interface for analysis history and exports

## Core Capabilities

- Text discussion analysis with participant, decision, and action extraction
- Audio transcription pipeline with cloud and local model options
- Video audio extraction followed by transcription and analysis
- PDF text extraction and analysis support
- Transcript visibility in UI before final analysis
- Analysis history persistence and retrieval
- Export-friendly structured result format

## System Architecture

```mermaid
flowchart TD
    A[User Input] --> B{Input Type}
    B -->|Text| C[Text Analyzer]
    B -->|Audio| D[Transcription Layer]
    B -->|Video| E[Audio Extraction]
    B -->|Document| F[PDF Text Extraction]

    E --> D
    D --> C
    F --> C

    C --> G[Structured Analysis Engine]
    G --> H[Summary + Decisions + Action Items]
    G --> I[Sentiment + Engagement + Topics]
    H --> J[UI Results]
    I --> J
    J --> K[History Store]
```

## Processing Pipeline

```mermaid
sequenceDiagram
    participant U as User
    participant UI as Frontend
    participant TX as Transcription/Extraction
    participant AE as Analysis Engine
    participant DB as History

    U->>UI: Upload/record/select input
    UI->>TX: Convert to analyzable text
    TX-->>UI: Transcript or extracted text
    UI->>AE: Request structured analysis
    AE-->>UI: AnalysisResult payload
    UI->>DB: Persist history entry
    UI-->>U: Render insights + downloadable output
```

## Analysis Engine Design

The analysis engine is implemented in `src/lib/analysis-engine.ts` and follows an explicit, rule-driven pipeline.

### 1. Parsing and Normalization

- Detects labeled speaker lines where available
- Falls back to sentence/clause splitting for monologue input
- Applies message normalization for consistent output formatting

### 2. Transcript Style Classification

- Detects whether content behaves like dialogue or monologue
- Uses style to tune extraction strictness, especially for action items

### 3. Decision Extraction

- Uses decision-intent patterns (`decided`, `agree`, `finalize`, `approved`, etc.)
- Returns concise decision list with normalized phrasing

### 4. Action Item Extraction

- Captures explicit commitments and assignment-like statements
- Supports deadline extraction with constrained date/time patterns
- Applies stricter filtering for monologue transcripts to reduce false positives
- Deduplicates repeated tasks

### 5. Topic Detection

- Keyword-based topic map across frontend, backend, testing, planning, documentation, and AI/ML
- Ranks topics by hit density to improve relevance ordering

### 6. Sentiment and Engagement

- Per-message sentiment using positive/negative lexical scoring
- Participant engagement percentages from message distribution

## Multi-Modal Input Strategy

### Audio

- Cloud route: `src/app/api/transcribe/route.ts` (Groq Whisper endpoint)
- Local route: browser-side model inference fallback
- Transcript is surfaced in UI before analysis execution

### Video

- Extracts audio stream client-side
- Sends extracted audio through transcription path
- Feeds resulting transcript into standard analysis engine

### Document (PDF)

- Extracts text pages using PDF parser
- Uses extracted text as primary analysis source

## Data Contract (Analysis Result)

All inputs converge to a single result structure for consistency:

- `summary`
- `decisions[]`
- `actionItems[]`
- `participants[]`
- `aiInsights[]`
- `topics[]`
- `sentimentByMessage[]`
- `engagement[]`
- `discussionFlow[]`
- Optional: `transcription`, `visualElements`

## Project Structure (Relevant Files)

- `src/app/page.tsx`: main workflow, UI orchestration, transcription controls
- `src/app/api/transcribe/route.ts`: cloud transcription endpoint
- `src/lib/analysis-engine.ts`: structured extraction and insight generation
- `src/lib/speech-to-text.ts`: cloud/local transcription utilities
- `src/lib/video-audio-extraction.ts`: video-to-audio pipeline
- `src/lib/pdf-extraction.ts`: PDF text extraction
- `src/lib/analysis-history.ts`: history persistence helpers

## Technical Stack

- Next.js (App Router)
- React + TypeScript
- Tailwind-based UI components
- Browser media APIs for recording and extraction
- Optional cloud transcription provider integration

## Local Development

```bash
npm install
npm run dev
```

Environment requirements (server-side):

- `GROQ_API_KEY` (required for cloud transcription route)

## Quality and Safety Decisions

- No synthetic analysis is produced when transcription is unavailable
- Clear failure messaging is preferred over fabricated outputs
- Environment files remain untracked via `.gitignore` (`.env*`)
- Structured outputs are deterministic and auditable

## Current Scope and Limitations

- Heuristic extraction is explainable but less semantic than full LLM interpretation
- PDF extraction supports text-based PDFs; scanned OCR is out of scope
- Accuracy remains dependent on transcription quality for audio/video workflows

## Resume-Oriented Summary

DiscussionAI demonstrates end-to-end product engineering across frontend, backend API integration, multi-modal preprocessing, and deterministic NLP-style analysis. It combines practical UX decisions (transcript transparency, fallback behavior, history) with production-focused implementation constraints (safe secret handling, structured outputs, and maintainable processing layers).
