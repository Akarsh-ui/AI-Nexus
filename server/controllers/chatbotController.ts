import type { Request, Response } from 'express';
import {
  getAllPublicChatbots,
  getPublicChatbot,
  isValidChatbotId,
} from '../config/chatbots.ts';

export function listChatbots(_req: Request, res: Response): void {
  res.status(200).json({ chatbots: getAllPublicChatbots() });
}

export function getChatbotById(req: Request, res: Response): void {
  const { id } = req.params;
  if (!id || !isValidChatbotId(id)) {
    res.status(404).json({ error: 'Requested AI expert was not found.' });
    return;
  }
  res.status(200).json({ chatbot: getPublicChatbot(id) });
}
