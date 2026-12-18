// components/chatbot/ChatWindow.jsx
import { useState, useEffect, useRef } from 'react';
import ChatMessage from './ChatMessage';
import ChatInput from './ChatInput';
import SuggestedPrompts from './SuggestedPrompts';
import { suggestedPrompts, chipToQuestion } from '../../chatbotData/responseEngine';
import {
  sendChatMessageApi,
  getChatHistoryApi,
  clearChatHistoryApi,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

function getWelcomeMessage(t) {
  return {
    id: 'welcome',
    sender: 'bot',
    text: t
      ? t('chatbot.greeting')
      : "👋 Hi! I'm **EliteBot** — your smart campus assistant!\n\nI can help with food ordering, rides, groceries, delivery times, and more.\n\nTry a quick action below or just type your question! 😊",
    timestamp: Date.now(),
    followUps: [],
  };
}

function mapServerMessage(doc) {
  return {
    id: doc._id || doc.id || `${doc.sender}-${Date.now()}`,
    sender: doc.sender,
    text: doc.message,
    timestamp: doc.timestamp || doc.createdAt || Date.now(),
    followUps: Array.isArray(doc.followUps) ? doc.followUps : [],
  };
}

function TypingIndicator() {
  return (
    <div className="chat-message bot typing-row">
      <div className="bot-avatar">🤖</div>
      <div className="message-bubble typing-bubble">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
      </div>
    </div>
  );
}

/** Inline follow-up chips shown beneath a bot reply */
function FollowUpChips({ chips, onSelect }) {
  if (!chips || chips.length === 0) return null;
  return (
    <div className="followup-chips">
      {chips.map((chip) => (
        <button
          key={chip}
          className="prompt-chip followup-chip"
          type="button"
          onClick={() => onSelect(chip)}
        >
          {chip}
        </button>
      ))}
    </div>
  );
}

export default function ChatWindow({ onClose }) {
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const hasToken = isAuthenticated && Boolean(localStorage.getItem('elitex_token'));

  const [messages, setMessages] = useState([getWelcomeMessage(t)]);
  const [historyLoading, setHistoryLoading] = useState(hasToken);
  const [isTyping, setIsTyping] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [chatError, setChatError] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(true);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, historyLoading]);

  // Load authenticated user's persisted MongoDB chat history when opened
  useEffect(() => {
    if (!hasToken) return;

    let active = true;
    getChatHistoryApi()
      .then((data) => {
        if (!active) return;
        const stored = Array.isArray(data?.messages) ? data.messages.map(mapServerMessage) : [];
        if (stored.length > 0) {
          setMessages([getWelcomeMessage(t), ...stored]);
          setShowSuggestions(false);
        } else {
          setMessages([getWelcomeMessage(t)]);
          setShowSuggestions(true);
        }
        setChatError('');
        setHistoryLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setChatError(err?.message || 'Unable to load previous chat history.');
        setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasToken, t]);

  async function handleUserMessage(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed || isTyping) return;

    setChatError('');
    setShowSuggestions(false);

    if (!hasToken) {
      const guestUserMsg = {
        id: `guest-u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
        timestamp: Date.now(),
        followUps: [],
      };
      const guestBotMsg = {
        id: `guest-b-${Date.now() + 1}`,
        sender: 'bot',
        text: '🔐 Please **sign in** to your EliteX account to chat with EliteBot and save your conversation history.',
        timestamp: Date.now() + 1,
        followUps: [],
      };
      setMessages((prev) => [...prev, guestUserMsg, guestBotMsg]);
      return;
    }

    const tempId = `pending-${Date.now()}`;
    const optimisticUserMsg = {
      id: tempId,
      sender: 'user',
      text: trimmed,
      timestamp: Date.now(),
      followUps: [],
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);
    setIsTyping(true);

    try {
      const data = await sendChatMessageApi(trimmed);
      const savedUser = data?.userMessage
        ? mapServerMessage(data.userMessage)
        : optimisticUserMsg;
      const savedBot = data?.botMessage
        ? mapServerMessage(data.botMessage)
        : {
            id: `bot-${Date.now()}`,
            sender: 'bot',
            text: data?.reply || 'Response received.',
            timestamp: Date.now(),
            followUps: data?.followUps || [],
          };

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        savedUser,
        savedBot,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setChatError(err?.message || 'Failed to send message. Please try again.');
    } finally {
      setIsTyping(false);
    }
  }

  function handleChipClick(chip) {
    const question = chipToQuestion[chip] || chip;
    handleUserMessage(question);
  }

  async function handleClear() {
    if (clearing || isTyping) return;
    setChatError('');

    if (!hasToken) {
      setMessages([getWelcomeMessage(t)]);
      setShowSuggestions(true);
      return;
    }

    setClearing(true);
    try {
      await clearChatHistoryApi();
      setMessages([getWelcomeMessage(t)]);
      setShowSuggestions(true);
    } catch (err) {
      setChatError(err?.message || 'Failed to clear chat history.');
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="chat-window" role="dialog" aria-label="EliteBot chat window">
      {/* ── Header ── */}
      <div className="chat-header">
        <div className="chat-header-info">
          <div className="chat-avatar-large">🤖</div>
          <div>
            <h4 className="chat-title">EliteBot</h4>
            <span className="chat-status">
              <span className="status-dot" />
              Online — always here to help
            </span>
          </div>
        </div>
        <div className="chat-header-actions">
          <button
            className="chat-header-btn"
            onClick={handleClear}
            disabled={clearing || isTyping}
            title="Clear chat"
            aria-label="Clear chat"
            type="button"
          >
            🗑️
          </button>
          <button
            className="chat-header-btn close-btn"
            onClick={onClose}
            title="Close"
            aria-label="Close chatbot"
            type="button"
          >
            ✕
          </button>
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="chat-messages" role="log" aria-live="polite">
        {historyLoading && (
          <div style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)', padding: '6px 0' }}>
            Loading previous chat history...
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id}>
            <ChatMessage message={msg} />
            {msg.sender === 'bot' && (
              <FollowUpChips chips={msg.followUps} onSelect={handleChipClick} />
            )}
          </div>
        ))}

        {chatError && (
          <div
            role="alert"
            style={{
              padding: '8px 12px',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.12)',
              color: '#dc2626',
              fontSize: '0.82rem',
            }}
          >
            ⚠️ {chatError}
          </div>
        )}

        {isTyping && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

      {/* ── Opening suggestions ── */}
      {showSuggestions && (
        <SuggestedPrompts prompts={suggestedPrompts} onSelect={(text) => handleUserMessage(text)} />
      )}

      {/* ── Input ── */}
      <ChatInput onSend={handleUserMessage} disabled={isTyping || clearing} t={t} />
    </div>
  );
}
