import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { chatbotApi } from '@/lib/api-client';

export interface ChartData {
  label: string;
  value: number;
}

export interface ChartConfig {
  type: 'bar' | 'line' | 'pie' | 'area' | 'treemap' | 'radar' | 'heatmap';
  data: any[];
  title?: string;
  keys?: string[];
  insight?: string;
}

export interface BusinessCardConfig {
  title: string;
  value: string | number;
  change?: number;
  status?: 'healthy' | 'warning' | 'danger' | 'info';
  description?: string;
  footer?: string;
}

export interface Action {
  label: string;
  type: 'query' | 'link' | 'system';
  payload: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status?: string;
  chart?: ChartConfig;
  card?: BusinessCardConfig;
  actions?: Action[];
  suggestions?: string[];
  timestamp: string;
  metadata?: any;
}

export interface PredefinedQuestion {
  id: number;
  category: string;
  question: string;
}

interface ChatbotState {
  messages: Message[];
  predefinedQuestions: PredefinedQuestion[];
  loading: boolean;
  error: string | null;
}

const initialState: ChatbotState = {
  messages: [],
  predefinedQuestions: [],
  loading: false,
  error: null,
};

// Async thunks
export const fetchChatHistory = createAsyncThunk(
  'chatbot/fetchHistory',
  async (params: { customerId?: string; vendorId?: string } = {}, { rejectWithValue }) => {
    try {
      const response = await chatbotApi.getHistory(params);
      return response.data?.history || [];
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch history');
    }
  }
);

export const fetchPredefinedQuestions = createAsyncThunk(
  'chatbot/fetchQuestions',
  async (_, { rejectWithValue }) => {
    try {
      const response = await chatbotApi.getQuestions();
      return response.data?.questions || [];
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch questions');
    }
  }
);

export const askQuestion = createAsyncThunk(
  'chatbot/ask',
  async (question: string, { dispatch, rejectWithValue }) => {
    try {
      // Add user message
      dispatch(addMessage({
        id: `user-${Date.now()}`,
        role: 'user',
        content: question,
        timestamp: new Date().toISOString()
      }));

      const response = await chatbotApi.ask({ question });
      return {
        role: 'assistant',
        content: response.data?.answer || 'Sorry, I could not process your question.',
        suggestions: response.data?.suggestions || [],
        chart: response.data?.chart || null,
        card: response.data?.card || null,
        actions: response.data?.actions || [],
      };
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to get response');
    }
  }
);

export const streamQuestion = createAsyncThunk(
  'chatbot/stream',
  async ({ question, context }: { question: string; context?: { path: string; title: string } }, { dispatch, rejectWithValue }) => {
    try {
      // Add initial user message and empty AI message
      const userId = `user-${Date.now()}`;
      dispatch(addMessage({
        id: userId,
        role: 'user',
        content: question,
        timestamp: new Date().toISOString()
      }));

      const assistantId = `assistant-${Date.now()}`;
      dispatch(addMessage({
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        status: 'Thinking...'
      }));

      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8081/api';
      const response = await fetch(`${baseUrl}/v1/chatbot/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          question,
          pageContext: context
        })
      });

      if (!response.ok) throw new Error('Failed to start stream');

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No reader available');

      let fullAnswer = '';
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const event = JSON.parse(line.substring(6));
              if (event.type === 'analysis') {
                dispatch(updateLastMessage({ status: 'Analyzing your query...' }));
              }
              if (event.type === 'data') {
                dispatch(updateLastMessage({ status: 'Fetching business data...' }));
              }
              if (event.type === 'knowledge') {
                dispatch(updateLastMessage({ status: 'Searching company documents...' }));
              }
              if (event.type === 'chart') {
                dispatch(updateLastMessage({ chart: event.data }));
              }
              if (event.type === 'card') {
                dispatch(updateLastMessage({ card: event.data }));
              }
              if (event.type === 'actions') {
                dispatch(updateLastMessage({ actions: event.data }));
              }
              if (event.type === 'chunk' && event.text) {
                fullAnswer += event.text;
                dispatch(updateLastMessage({ content: fullAnswer, status: 'Generating insights...' }));
              }
              if (event.type === 'complete') {
                dispatch(updateLastMessage({ status: '' }));
              }
              if (event.type === 'error') {
                dispatch(updateLastMessage({
                  content: `Error: ${event.error || 'Something went wrong streaming response'}`,
                  status: ''
                }));
              }
            } catch (e) {
              // Partial JSON, ignore
            }
          }
        }
      }

      return { success: true };
    } catch (error: any) {
      return rejectWithValue(error.message || 'Streaming failed');
    }
  }
);

export const clearChatHistory = createAsyncThunk(
  'chatbot/clear',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      await chatbotApi.clearHistory();
      dispatch(clearMessages());
      return { success: true };
    } catch (error: any) {
      return rejectWithValue(error.message || 'Failed to clear history');
    }
  }
);

const chatbotSlice = createSlice({
  name: 'chatbot',
  initialState,
  reducers: {
    addMessage: (state, action: PayloadAction<Message>) => {
      state.messages.push(action.payload);
    },
    updateLastMessage: (state, action: PayloadAction<{ content?: string; status?: string; chart?: ChartConfig; card?: BusinessCardConfig; actions?: Action[]; suggestions?: string[] }>) => {
      if (state.messages.length > 0) {
        const last = state.messages[state.messages.length - 1];
        if (action.payload.content !== undefined) last.content = action.payload.content;
        if (action.payload.status !== undefined) last.status = action.payload.status;
        if (action.payload.chart !== undefined) last.chart = action.payload.chart;
        if (action.payload.card !== undefined) last.card = action.payload.card;
        if (action.payload.actions !== undefined) last.actions = action.payload.actions;
        if (action.payload.suggestions !== undefined) last.suggestions = action.payload.suggestions;
      }
    },
    clearMessages: (state) => {
      state.messages = [];
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch history
      .addCase(fetchChatHistory.fulfilled, (state, action) => {
        state.messages = action.payload;
      })
      // Fetch questions
      .addCase(fetchPredefinedQuestions.fulfilled, (state, action) => {
        state.predefinedQuestions = Array.isArray(action.payload) ? action.payload : [];
      })
      // Ask question
      .addCase(askQuestion.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(askQuestion.fulfilled, (state, action) => {
        state.loading = false;
        const message: Message = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: action.payload.content,
          chart: action.payload.chart,
          card: action.payload.card,
          actions: action.payload.actions,
          suggestions: action.payload.suggestions,
          timestamp: new Date().toISOString(),
        };
        state.messages.push(message);
      })
      .addCase(askQuestion.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Stream question
      .addCase(streamQuestion.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(streamQuestion.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(streamQuestion.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { addMessage, updateLastMessage, clearMessages } = chatbotSlice.actions;
export default chatbotSlice.reducer;

