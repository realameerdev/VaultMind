import {NextFunction, Request, Response} from 'express';
import {AiChatHistoryItem, aiService} from '../services/ai.service';
import {WorkspaceSnapshotInput} from '../services/vaultmind-kb';
import {ValidationError} from '../utils/errors';

export async function analyzeTreasury(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
    if (!prompt.trim()) {
      throw new ValidationError('Prompt is required.');
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history: AiChatHistoryItem[] = rawHistory
      .filter((item: unknown): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((item: Record<string, unknown>) => ({
        role:
          item['role'] === 'user' || item['role'] === 'assistant' || item['role'] === 'model'
            ? item['role']
            : 'user',
        content: typeof item['content'] === 'string' ? item['content'] : '',
      }));

    const workspaceContext =
      typeof req.body?.workspaceContext === 'object' && req.body.workspaceContext !== null
        ? (req.body.workspaceContext as WorkspaceSnapshotInput)
        : undefined;

    const result = await aiService.analyzeTreasury({
      prompt,
      history,
      workspaceContext,
      portfolioContext: req.body?.portfolioContext ?? {},
      policies: Array.isArray(req.body?.policies) ? req.body.policies : [],
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
}
