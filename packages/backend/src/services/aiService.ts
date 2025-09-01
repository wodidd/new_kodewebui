import axios from 'axios';

// Supported AI model providers
enum AIModelProvider {
  CLAUDE = 'claude',
  OPENAI = 'openai'
}

// Supported AI models
enum AIModel {
  CLAUDE_3_5_SONNET = 'claude-3-5-sonnet-20241022',
  GPT_4O = 'gpt-4o',
  GPT_4O_MINI = 'gpt-4o-mini'
}

// Chat message roles
enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

// AI service configuration
interface AIConfig {
  claudeApiKey?: string;
  openaiApiKey?: string;
  baseUrls?: {
    claude?: string;
    openai?: string;
  };
}

// Message format for API requests
interface APIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// Claude API response
interface ClaudeResponse {
  content: Array<{
    text: string;
  }>;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

// OpenAI API response
interface OpenAIResponse {
  choices: Array<{
    message: {
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
  };
}

// AI Service class
export class AIService {
  private config: AIConfig;

  constructor(config?: AIConfig) {
    this.config = {
      claudeApiKey: 'your-claude-api-key', // TODO: Use environment variables
      openaiApiKey: 'your-openai-api-key', // TODO: Use environment variables
      baseUrls: {
        claude: 'https://api.anthropic.com',
        openai: 'https://api.openai.com'
      },
      ...config
    };
  }

  // Send message to Claude API
  private async sendToClaude(
    messages: APIMessage[],
    model: AIModel,
    options?: { temperature?: number; maxTokens?: number }
  ): Promise<{ content: string; usage: { inputTokens: number; outputTokens: number } }> {
    if (!this.config.claudeApiKey) {
      throw new Error('Claude API key not configured');
    }

    const response = await axios.post(
      `${this.config.baseUrls!.claude}/v1/messages`,
      {
        model,
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature || 0.7,
        messages
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.config.claudeApiKey,
          'anthropic-version': '2023-06-01'
        },
        timeout: 30000
      }
    );

    const data: ClaudeResponse = response.data;
    return {
      content: data.content[0]?.text || '',
      usage: {
        inputTokens: data.usage.input_tokens,
        outputTokens: data.usage.output_tokens
      }
    };
  }

  // Send message to OpenAI API
  private async sendToOpenAI(
    messages: APIMessage[],
    model: AIModel,
    options?: { temperature?: number; maxTokens?: number }
  ): Promise<{ content: string; usage: { inputTokens: number; outputTokens: number } }> {
    if (!this.config.openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const response = await axios.post(
      `${this.config.baseUrls!.openai}/v1/chat/completions`,
      {
        model,
        messages,
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature || 0.7
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.config.openaiApiKey}`
        },
        timeout: 30000
      }
    );

    const data: OpenAIResponse = response.data;
    return {
      content: data.choices[0]?.message.content || '',
      usage: {
        inputTokens: data.usage.prompt_tokens,
        outputTokens: data.usage.completion_tokens
      }
    };
  }

  // Format messages for API
  private formatMessages(messages: Array<{ role: MessageRole; content: string }>): APIMessage[] {
    return messages.map(msg => ({
      role: msg.role === MessageRole.USER ? 'user' :
           msg.role === MessageRole.ASSISTANT ? 'assistant' : 'system',
      content: msg.content
    }));
  }

  // Determine provider from model
  private getProviderFromModel(model: AIModel): AIModelProvider {
    switch (model) {
      case AIModel.CLAUDE_3_5_SONNET:
        return AIModelProvider.CLAUDE;
      case AIModel.GPT_4O:
      case AIModel.GPT_4O_MINI:
        return AIModelProvider.OPENAI;
      default:
        throw new Error(`Unsupported model: ${model}`);
    }
  }

  // Send message to AI model
  async sendMessage(
    messages: Array<{ role: MessageRole; content: string }>,
    model: AIModel,
    options?: { temperature?: number; maxTokens?: number }
  ): Promise<{ content: string; usage: { inputTokens: number; outputTokens: number } }> {
    const provider = this.getProviderFromModel(model);
    const formattedMessages = this.formatMessages(messages);

    try {
      switch (provider) {
        case AIModelProvider.CLAUDE:
          return await this.sendToClaude(formattedMessages, model, options);
        case AIModelProvider.OPENAI:
          return await this.sendToOpenAI(formattedMessages, model, options);
        default:
          throw new Error(`Unsupported provider: ${provider}`);
      }
    } catch (error) {
      console.error('AI API error:', error);
      throw new Error(`Failed to communicate with ${provider} API`);
    }
  }

  // Stream response (placeholder for future implementation)
  async *streamMessage(
    messages: Array<{ role: MessageRole; content: string }>,
    model: AIModel,
    options?: { temperature?: number; maxTokens?: number }
  ): AsyncGenerator<string, void, unknown> {
    // For now, just return the full response
    // TODO: Implement actual streaming when WebSocket is ready
    const result = await this.sendMessage(messages, model, options);
    yield result.content;
  }

  // Validate API keys
  async validateKeys(): Promise<Record<AIModelProvider, boolean>> {
    const results = {
      [AIModelProvider.CLAUDE]: false,
      [AIModelProvider.OPENAI]: false
    };

    // Test Claude API
    if (this.config.claudeApiKey) {
      try {
        await this.sendToClaude([{ role: 'user', content: 'Hello' }], AIModel.CLAUDE_3_5_SONNET, { maxTokens: 10 });
        results[AIModelProvider.CLAUDE] = true;
      } catch (error) {
        console.error('Claude API validation failed:', error);
      }
    }

    // Test OpenAI API
    if (this.config.openaiApiKey) {
      try {
        await this.sendToOpenAI([{ role: 'user', content: 'Hello' }], AIModel.GPT_4O_MINI, { maxTokens: 10 });
        results[AIModelProvider.OPENAI] = true;
      } catch (error) {
        console.error('OpenAI API validation failed:', error);
      }
    }

    return results;
  }
}