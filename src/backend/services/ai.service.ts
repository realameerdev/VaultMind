import {Content, GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import {getBackendConfig} from '../config/env';
import {ConfigurationError, UpstreamError, ValidationError} from '../utils/errors';
import {logger} from '../utils/logger';
import {
  VAULTMIND_KNOWLEDGE_BASE,
  WorkspaceSnapshotInput,
  buildWorkspaceContextSummary,
} from './vaultmind-kb';

export interface AiChatHistoryItem {
  role: 'user' | 'assistant' | 'model';
  content: string;
}

export interface AiHighlightItem {
  label: string;
  value: string;
  tone: 'positive' | 'warning' | 'neutral';
}

export interface AiAnalyzeResult {
  source: 'gemini-live';
  reply: string;
  highlights: AiHighlightItem[];
  generatedAt: string;
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description:
        'Clear, structured, multi-sentence plain-text treasury analysis (no markdown ** or ### syntax; use clean paragraphs and • bullets where helpful).',
    },
    highlights: {
      type: Type.ARRAY,
      description:
        '0 to 3 concise metric cards summarizing key figures relevant to the user question.',
      items: {
        type: Type.OBJECT,
        properties: {
          label: {type: Type.STRING},
          value: {type: Type.STRING},
          tone: {
            type: Type.STRING,
            enum: ['positive', 'warning', 'neutral'],
          },
        },
        required: ['label', 'value', 'tone'],
      },
    },
  },
  required: ['reply', 'highlights'],
};

function sanitizeReplyText(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function buildAlternatingHistory(history: AiChatHistoryItem[]): Content[] {
  const cleaned: {role: 'user' | 'model'; text: string}[] = [];

  for (const item of history.slice(-16)) {
    const text = typeof item?.content === 'string' ? item.content.trim().slice(0, 1500) : '';
    if (!text) continue;
    const role: 'user' | 'model' = item.role === 'user' ? 'user' : 'model';

    // Gemini chat history must start with a user turn (skip leading welcome messages)
    if (cleaned.length === 0 && role === 'model') continue;

    const prev = cleaned[cleaned.length - 1];
    if (prev && prev.role === role) {
      prev.text = `${prev.text}\n${text}`.slice(0, 2000);
    } else {
      cleaned.push({role, text});
    }
  }

  // History passed into chats.create must end on a model turn before sendMessage()
  if (cleaned.length > 0 && cleaned[cleaned.length - 1]?.role === 'user') {
    cleaned.pop();
  }

  return cleaned.slice(-10).map((turn) => ({
    role: turn.role,
    parts: [{text: turn.text}],
  }));
}

function parseStructuredResponse(rawText: string): {
  reply: string;
  highlights: AiHighlightItem[];
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {reply: '', highlights: []};
  }

  try {
    const parsed = JSON.parse(trimmed) as {
      reply?: unknown;
      highlights?: unknown[];
    };
    const reply =
      typeof parsed.reply === 'string' ? sanitizeReplyText(parsed.reply) : sanitizeReplyText(trimmed);
    const highlights: AiHighlightItem[] = Array.isArray(parsed.highlights)
      ? parsed.highlights
          .slice(0, 3)
          .filter((h): h is Record<string, unknown> => typeof h === 'object' && h !== null)
          .map((h): AiHighlightItem => {
            const rawTone = h['tone'];
            const tone: AiHighlightItem['tone'] =
              rawTone === 'positive' || rawTone === 'warning' || rawTone === 'neutral'
                ? rawTone
                : 'neutral';
            return {
              label: String(h['label'] ?? '').slice(0, 48),
              value: String(h['value'] ?? '').slice(0, 48),
              tone,
            };
          })
          .filter((h) => h.label.length > 0 && h.value.length > 0)
      : [];

    return {reply, highlights};
  } catch {
    return {
      reply: sanitizeReplyText(trimmed),
      highlights: [],
    };
  }
}

export class AiService {
  async analyzeTreasury(input: {
    prompt: string;
    history?: AiChatHistoryItem[];
    workspaceContext?: WorkspaceSnapshotInput;
    portfolioContext?: unknown;
    policies?: unknown[];
  }): Promise<AiAnalyzeResult> {
    const cfg = getBackendConfig();
    if (!cfg.geminiApiKey) {
      logger.warn('ai', 'Live AI requested while GEMINI_API_KEY is not configured');
      throw new ConfigurationError(
        'MISSING_API_KEY',
        'Live AI treasury analysis is temporarily unavailable right now. Please try Demo AI in the meantime.',
      );
    }

    const prompt = input.prompt.trim();
    if (!prompt || prompt.length > 2000) {
      throw new ValidationError('Prompt must be between 1 and 2000 characters.');
    }

    const workspaceJson = buildWorkspaceContextSummary(
      input.workspaceContext,
      input.portfolioContext,
      input.policies ?? [],
    );

    const systemInstruction = `You are VaultMind Copilot, an institutional-grade Solana treasury intelligence analyst embedded directly inside the user's VaultMind workspace.

${VAULTMIND_KNOWLEDGE_BASE}

CURRENT LIVE USER WORKSPACE STATE (AUTHORITATIVE JSON):
${workspaceJson}

BEHAVIOR & RESPONSE RULES:
1. Ground every answer strictly in the Current Live User Workspace State above AND the VaultMind Knowledge Base. Quote exact numbers, percentages, policy names, alert states, and wallet status from the JSON when present.
2. Distinguish clearly between Demo Mode ($1,248,420 simulated portfolio) and Wallet Mode (live connected wallet balances). If Wallet Mode is active with $0.00 / 0 assets, state that transparently and explain how to reload on-chain balances or view Demo Mode. If a wallet portfolio error exists, explain it and suggest using "Reload On-Chain".
3. When the user asks follow-up questions ("what about SOL?", "how much to rebalance?", "how do I simulate that?"), use prior conversation turns seamlessly AND reference specific VaultMind features/pages (Scenario Simulator, Policies & Alerts, Analytics, Live Market).
4. Format \`reply\` cleanly in plain text without raw Markdown syntax (never output **bold**, ### headings, or backticks). Use short paragraphs or simple "• " bullet lines under ~160 words.
5. Populate 0 to 3 concise \`highlights\` metric objects matching the question.
6. Never claim autonomous trade execution; always frame insights as informational treasury analysis, not financial advice.`;

    const history = buildAlternatingHistory(input.history ?? []);

    const ai = new GoogleGenAI({
      apiKey: cfg.geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const modelCandidates = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;
    let lastError: unknown = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const model = modelCandidates[attempt % modelCandidates.length];
      try {
        const chat = ai.chats.create({
          model,
          history,
          config: {
            systemInstruction,
            thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        });

        const response = await chat.sendMessage({message: prompt});
        const rawText = response.text?.trim() ?? '';
        const {reply, highlights} = parseStructuredResponse(rawText);

        if (!reply) {
          logger.warn('ai', 'AI model returned an empty response', {attempt, model});
          lastError = new UpstreamError(
            'AI_EMPTY_RESPONSE',
            'AI analysis could not be generated right now. Please try again.',
            502,
          );
          continue;
        }

        return {
          source: 'gemini-live',
          reply,
          highlights,
          generatedAt: new Date().toISOString(),
        };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn('ai', 'AI attempt failed', {attempt, model, message: msg});

        const nonRetryable =
          msg.includes('API_KEY_INVALID') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('INVALID_ARGUMENT');

        if (!nonRetryable && attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
          continue;
        }
        break;
      }
    }

    if (lastError instanceof ConfigurationError || lastError instanceof UpstreamError) {
      throw lastError;
    }

    const message = lastError instanceof Error ? lastError.message : 'Unknown error';
    logger.error('ai', 'AI analysis request failed after retries', {message});

    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      throw new UpstreamError(
        'AI_RATE_LIMITED',
        'AI request limit reached briefly. Please wait a few seconds and try again.',
        429,
      );
    }

    if (message.includes('503') || message.includes('UNAVAILABLE')) {
      throw new UpstreamError(
        'AI_HIGH_DEMAND',
        'The AI service is briefly experiencing high demand. Please retry in a few seconds.',
        503,
      );
    }

    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      throw new UpstreamError(
        'AI_KEY_INVALID',
        'Live AI configuration could not be authenticated. Please check the API key configuration.',
        502,
      );
    }

    throw new UpstreamError(
      'AI_UPSTREAM_ERROR',
      'Live AI analysis is temporarily unavailable right now. Please try again shortly.',
      502,
    );
  }
}

export const aiService = new AiService();
