import { useState, useRef, useEffect } from 'react';
import { Send, BrainCircuit, User, Sparkles, RefreshCw, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const SUGGESTIONS = [
  'How much did I spend this month?',
  'What is my largest expense category?',
  'Compare my spending this month vs last month',
  'Which subscriptions am I paying for?',
  'How much have I saved this month?',
  'Should I be worried about my spending?',
];

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-4 py-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  );
}

export default function AIAssistant() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hi ${user?.name?.split(' ')[0] || 'there'}! 👋 I'm Monetra, your AI financial assistant. I have access to your real financial data and can answer detailed questions about your spending, income, budgets, and more. What would you like to know?`,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('chat'); // 'chat' | 'agent' | 'rag'
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const msg = text || input.trim();
    if (!msg || loading) return;
    setInput('');

    const userMsg = { role: 'user', content: msg, timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      let endpoint, payload;
      if (mode === 'agent') {
        endpoint = '/ai/agent';
        payload = { question: msg };
      } else if (mode === 'rag') {
        endpoint = '/ai/rag/query';
        payload = { question: msg };
      } else {
        endpoint = '/ai/chat';
        payload = {
          message: msg,
          conversationHistory: messages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        };
      }

      const res = await api.post(endpoint, payload, { timeout: 90000 });
      const assistantContent =
        res.data.response ||
        res.data.answer ||
        res.data.message ||
        'No response generated.';

      const assistantMsg = {
        role: 'assistant',
        content: assistantContent,
        timestamp: new Date(),
        toolsUsed: res.data.tools_used || [],
        executionLog: res.data.execution_log || [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const status = err.response?.status;
      const serverDetail = err.response?.data?.detail || err.response?.data?.message;
      let errorMessage = 'Sorry, I encountered an error. Please make sure the AI engine is running.';
      if (status === 503 && err.response?.data?.message === 'AI engine unavailable') {
        errorMessage = 'Sorry, the AI engine is not reachable. Please make sure the AI engine is running on port 8000.';
      } else if (serverDetail) {
        errorMessage = `Sorry, I encountered an error: ${serverDetail}`;
      } else if (err.code === 'ECONNABORTED') {
        errorMessage = 'The AI request timed out. Please try again.';
      }
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: errorMessage,
          timestamp: new Date(),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([{
      role: 'assistant',
      content: 'Chat cleared. How can I help you with your finances?',
      timestamp: new Date(),
    }]);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)] max-w-4xl mx-auto">
      {/* Header */}
      <div className="card-sm flex items-center justify-between mb-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
            <BrainCircuit size={20} className="text-emerald-400" />
          </div>
          <div>
            <h1 className="text-white font-semibold">Monetra AI Assistant</h1>
            <p className="text-gray-500 text-xs">Powered by Gemini · RAG · Agent</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Mode selector */}
          <div className="flex bg-navy-800 rounded-xl p-1 gap-1">
            {[
              { id: 'chat', label: 'Chat' },
              { id: 'agent', label: 'Agent' },
              { id: 'rag', label: 'RAG' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-colors
                  ${mode === m.id ? 'bg-emerald-500 text-white' : 'text-gray-400 hover:text-white'}`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <button onClick={clearChat} className="p-2 text-gray-400 hover:text-white hover:bg-navy-800 rounded-xl transition-colors">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* Mode description */}
      <div className="mb-3 shrink-0">
        {mode === 'agent' && (
          <div className="flex items-center gap-2 text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-3 py-2">
            <Zap size={12} /> Agent mode: AI selects and executes financial analysis tools automatically.
          </div>
        )}
        {mode === 'rag' && (
          <div className="flex items-center gap-2 text-xs text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-xl px-3 py-2">
            <Sparkles size={12} /> RAG mode: Answers grounded in your indexed financial documents. Ingest data first if no results appear.
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4">
        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0
                ${msg.role === 'user' ? 'bg-emerald-500' : 'bg-navy-700'}`}>
                {msg.role === 'user'
                  ? <User size={16} className="text-white" />
                  : <BrainCircuit size={16} className="text-emerald-400" />}
              </div>
              <div className={`max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed
                  ${msg.role === 'user'
                    ? 'bg-emerald-500 text-white rounded-tr-sm'
                    : msg.error
                      ? 'bg-red-500/10 border border-red-500/20 text-red-400'
                      : 'bg-navy-800 text-gray-200 rounded-tl-sm'}`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
                {msg.toolsUsed?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {msg.toolsUsed.map((t) => (
                      <span key={t} className="badge badge-blue">{t}</span>
                    ))}
                  </div>
                )}
                <span className="text-gray-600 text-xs">
                  {msg.timestamp?.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-navy-700 flex items-center justify-center">
              <BrainCircuit size={16} className="text-emerald-400" />
            </div>
            <div className="bg-navy-800 rounded-2xl rounded-tl-sm">
              <TypingIndicator />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {messages.length <= 2 && (
        <div className="flex flex-wrap gap-2 mb-3 shrink-0">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => sendMessage(s)}
              className="text-xs bg-navy-800 hover:bg-navy-700 text-gray-300 hover:text-white px-3 py-1.5 rounded-full border border-navy-700 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="flex gap-3 shrink-0">
        <input
          className="input flex-1"
          placeholder="Ask about your finances..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
          disabled={loading}
        />
        <button
          onClick={() => sendMessage()}
          disabled={!input.trim() || loading}
          className="btn-primary px-4"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
