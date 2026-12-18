// components/chatbot/Chatbot.jsx
// Root wrapper — manages open/close state only
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import ChatbotButton from './ChatbotButton';
import ChatWindow from './ChatWindow';
import '../../styles/Chatbot.css';

export default function Chatbot() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="chatbot-container" aria-label="EliteBot widget">
      {/* Animated chat window — keyed by user ID so logout/account switch never leaks history */}
      <div className={`chat-window-wrapper ${isOpen ? 'visible' : ''}`}>
        {isOpen && <ChatWindow key={user?.id || 'guest'} onClose={() => setIsOpen(false)} />}
      </div>

      {/* Floating action button */}
      <ChatbotButton isOpen={isOpen} onClick={() => setIsOpen((o) => !o)} />
    </div>
  );
}
