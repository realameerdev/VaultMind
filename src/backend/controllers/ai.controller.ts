import {NextFunction, Request, Response} from 'express';
import {aiService} from '../services/ai.service';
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

    const result = await aiService.analyzeTreasury({
      prompt,
      portfolioContext: req.body?.portfolioContext ?? {},
      policies: Array.isArray(req.body?.policies) ? req.body.policies : [],
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
}
