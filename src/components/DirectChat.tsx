import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, Send, Phone, MoreHorizontal, 
  CheckCheck, Clock, ShieldCheck, Sparkles, X, Trash2
} from 'lucide-react';
import { Worker, Message } from '../types';
import { formatRelativeTime } from '../lib/utils';
import { createDirectChat, subscribeToChat, updateChatMessages } from '../services/chatService';

interface DirectChatProps {
  worker: Worker;
  userId: string;
  onBack: () => void;
  onCall: (worker: Worker) => void;
  onDelete?: (chatId: string) => void;
}

export default function DirectChat({ worker, userId, onBack, onCall, onDelete }: DirectChatProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showOptions, setShowOptions] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let unsubscribe: () => void;
    
    async function initChat() {
      setIsLoading(true);
      try {
        const id = await createDirectChat(userId, worker);
        setChatId(id);
        
        unsubscribe = subscribeToChat(id, (chat) => {
          if (chat) {
            const adapted = chat.messages.map(m => ({
              ...m,
              timestamp: m.timestamp?.toDate ? m.timestamp.toDate() : new Date(m.timestamp)
            }));
            setMessages(adapted);
          }
          setIsLoading(false);
        });
      } catch (error) {
        console.error("Error initializing chat:", error);
        setIsLoading(false);
      }
    }

    initChat();
    return () => unsubscribe?.();
  }, [worker.id, userId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!inputValue.trim() || !chatId) return;
    
    const newMessage = {
      id: Date.now().toString(),
      text: inputValue,
      senderId: userId,
      timestamp: new Date(),
      status: 'sent'
    };
    
    const updatedMessages = [...messages, newMessage];
    setInputValue('');
    await updateChatMessages(chatId, updatedMessages);
  };

  const quickReplies = [
    "Are you available?",
    "How much per hour?",
    "Can you come today?",
    "Send me a quote"
  ];

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-0 sm:p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onBack}
        className="fixed inset-0 bg-natural-900/40 z-[200]" 
      />
      <motion.div 
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.95 }}
        className="relative w-full h-full max-w-2xl bg-white sm:rounded-2xl shadow-xl flex flex-col overflow-hidden z-[210]"
      >
        {/* Header */}
      <div className="h-20 border-b border-natural-100 bg-white flex items-center px-4 gap-3 sticky top-0 z-10">
        <button 
          onClick={onBack}
          className="p-2 hover:bg-natural-50 rounded-full transition-colors text-natural-600"
        >
          <ArrowLeft size={24} />
        </button>
        
        <div className="flex-1 flex items-center gap-3">
          <div className="relative">
            <img 
              src={worker.image} 
              alt={worker.name}
              className="w-10 h-10 rounded-xl object-cover"
            />
            <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 border-2 border-white rounded-full ${
              worker.availability === 'available' || (!worker.availability && (worker as any).available) ? 'bg-green-500' : 
              worker.availability === 'busy' ? 'bg-amber-500' : 'bg-natural-400'
            }`} />
          </div>
          <div className="min-w-0">
            <h2 className="font-black text-natural-900 truncate leading-none mb-1">
              {worker.skill ? worker.skill : (worker.name || 'User')}
            </h2>
            <p className="text-[10px] font-black uppercase tracking-widest text-primary truncate leading-none">
              {worker.skill ? worker.name : 'Customer'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button 
            onClick={() => onCall(worker)}
            className="p-3 text-natural-400 hover:text-primary transition-colors hover:bg-primary/5 rounded-2xl"
          >
            <Phone size={20} />
          </button>
          
          <div className="relative">
            <button 
              onClick={() => setShowOptions(!showOptions)}
              className={`p-3 transition-colors rounded-2xl ${showOptions ? 'text-natural-900 bg-natural-100' : 'text-natural-400 hover:text-natural-900 hover:bg-natural-50'}`}
            >
              <MoreHorizontal size={20} />
            </button>
            
            <AnimatePresence>
              {showOptions && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowOptions(false)} />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    className="absolute right-0 top-14 w-48 bg-white rounded-2xl shadow-2xl border border-natural-100 py-2 z-20"
                  >
                    <button 
                      onClick={() => {
                        if (chatId && onDelete) {
                          onDelete(chatId);
                          setShowOptions(false);
                        }
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:bg-red-50 transition-colors text-sm font-black uppercase tracking-tight"
                    >
                      <Trash2 size={16} />
                      Delete Chat
                    </button>
                    <button 
                      onClick={() => setShowOptions(false)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-natural-700 hover:bg-natural-50 transition-colors text-sm font-black uppercase tracking-tight"
                    >
                      <X size={16} />
                      Cancel
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Trust Banner */}
      <div className="px-4 py-2 bg-natural-50 border-b border-natural-100 flex items-center justify-center gap-2">
        <ShieldCheck size={14} className="text-primary" />
        <span className="text-[10px] font-black uppercase tracking-widest text-muted">
          Encrypted Secure Korlyn Chat
        </span>
      </div>

      {/* Chat Thread */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth"
      >
        {isLoading ? (
          <div className="h-full flex flex-col items-center justify-center gap-4">
            <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
            <p className="text-[10px] font-black text-muted uppercase tracking-widest animate-pulse">Fetching Messages...</p>
          </div>
        ) : (
          <>
            <div className="text-center py-4">
              <span className="text-[10px] font-black text-muted uppercase bg-natural-100 px-3 py-1 rounded-full">
                Today
              </span>
            </div>

            {messages.map((msg) => (
              <div 
                key={msg.id}
                className={`flex ${msg.senderId === userId || msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[80%] flex flex-col ${msg.senderId === userId || msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`px-4 py-3 rounded-2xl ${
                    msg.senderId === userId || msg.sender === 'user'
                      ? 'bg-primary text-white rounded-br-none shadow-lg shadow-primary/10' 
                      : 'bg-natural-100 text-natural-900 rounded-bl-none'
                  }`}>
                    <p className="text-sm font-medium leading-relaxed">{msg.text}</p>
                  </div>
                  <div className="flex items-center gap-1 mt-1 px-1">
                    <span className="text-[9px] font-black text-muted uppercase">
                      {formatRelativeTime(msg.timestamp)}
                    </span>
                    {(msg.senderId === userId || msg.sender === 'user') && (
                      <CheckCheck size={12} className={msg.status === 'read' ? 'text-primary' : 'text-natural-300'} />
                    )}
                  </div>
                </div>
              </div>
            ))}
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-48 text-center px-8">
                <div className="w-16 h-16 bg-natural-50 text-natural-300 rounded-full flex items-center justify-center mb-4">
                  <Sparkles size={32} />
                </div>
                <h3 className="font-black text-natural-900 mb-1">Start the Conversation</h3>
                <p className="text-xs text-muted font-bold tracking-tight">Ask {worker.name} anything about their services!</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* In-chat Controls */}
      <div className="bg-white border-t border-natural-100 p-4 pt-2">
        {/* Quick Replies */}
        <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide no-scrollbar">
          {quickReplies.map((reply, i) => (
            <button 
              key={i}
              onClick={() => {
                setInputValue(reply);
                // Future: trigger actual send handleSend()
              }}
              className="whitespace-nowrap px-4 py-2 bg-white border-2 border-natural-100 rounded-full text-xs font-black text-natural-600 hover:border-primary hover:text-primary transition-all active:scale-95"
            >
              {reply}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="flex items-center gap-3 bg-natural-50 p-2 rounded-2xl border border-natural-100">
          <input 
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type a message..."
            className="flex-1 bg-transparent px-3 py-2 text-sm font-medium focus:outline-none placeholder:text-natural-400"
          />
          <button 
            onClick={handleSend}
            disabled={!inputValue.trim()}
            className="w-10 h-10 bg-primary text-white rounded-full flex items-center justify-center shadow-lg shadow-primary/20 disabled:opacity-50 disabled:shadow-none transition-all hover:scale-105 active:scale-95"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </motion.div>
    </div>
  );
}
