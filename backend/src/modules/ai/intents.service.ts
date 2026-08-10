import { Injectable } from '@nestjs/common';
import { ChatOpenAI } from '@langchain/openai';
import { INTENT_PROMPT } from './prompts/templates';

@Injectable()
export class IntentsService {
  private model = new ChatOpenAI({
    modelName: 'openai/gpt-4o-mini',
    temperature: 0,
    configuration: { baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1' },
  });

  async detectIntent(message: string): Promise<string> {
    const result = await this.model.invoke([
      { role: 'system', content: INTENT_PROMPT },
      { role: 'user', content: message },
    ]);
    return result.content.toString().trim();
  }
}
