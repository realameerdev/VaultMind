import {GoogleGenAI} from '@google/genai';
import {getBackendConfig} from '../config/env';
import {ConfigurationError, UpstreamError, ValidationError} from '../utils/errors';
import {logger} from '../utils/logger';

export class AiService {
  async analyzeTreasury(input: {
    prompt: string;
    portfolioContext: unknown;
    policies: unknown[];
  }): Promise<{source: 'gemini-live'; reply: string; generatedAt: string}> {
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

    try {
      const ai = new GoogleGenAI({
        apiKey: cfg.geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = `You are VaultMind, an objective, institutional-grade AI treasury intelligence analyst for Solana portfolios.
Rules:
- Be concise, structured, and analytical using exact numbers from the provided portfolio context.
- Never execute or attempt to execute transactions, and never claim automated trading capability.
- Frame outputs strictly as informational treasury analysis, not personalized investment advice.
- Keep responses under 180 words using clear paragraphs or concise bullets.`;

      const fullPrompt = `User question: ${prompt}

Current Portfolio Context (JSON):
${JSON.stringify(input.portfolioContext ?? {}, null, 2)}

Active Treasury Policies:
${JSON.stringify(input.policies ?? [], null, 2)}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: fullPrompt,
        config: {systemInstruction},
      });

      const reply = response.text?.trim();
      if (!reply) {
        logger.warn('ai', 'AI model returned an empty response');
        throw new UpstreamError(
          'AI_EMPTY_RESPONSE',
          'AI analysis could not be generated right now. Please try again.',
          502,
        );
      }

      return {
        source: 'gemini-live',
        reply,
        generatedAt: new Date().toISOString(),
      };
    } catch (err) {
      if (err instanceof ConfigurationError || err instanceof UpstreamError) {
        throw err;
      }
      logger.error('ai', 'AI analysis request failed', {
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      throw new UpstreamError(
        'AI_UPSTREAM_ERROR',
        'Live AI analysis is temporarily unavailable right now. Please try again shortly.',
        502,
      );
    }
  }
}

export const aiService = new AiService();
