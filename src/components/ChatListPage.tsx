import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, MessageSquare, ChevronRight, Search, Trash2, Clock 
} from 'lucide-react';
import { ChatSession } from '../services/chatService';
import { formatRelativeTime } from '../lib/utils';

interface ChatListPageProps {
  isOpen: boolean;
  onClose: () => void;
  chats: any[]; // Changed to any to handle direct conversations with workers
  onSelectChat: (chat: any) => void;
  onDeleteChat: (chatId: string) => void;
  isLoading?: boolean;
}

export const ChatListPage: React.FC<ChatListPageProps> = ({
  isOpen,
  onClose,
  chats,
  onSelectChat,
  onDeleteChat,
  isLoading = false
}) => {
  const [search, setSearch] = useState('');

  const filteredChats = chats.filter(chat => 
    chat.title.toLowerCase().includes(search.toLowerCase()) || 
    (chat.worker && chat.worker.name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-natural-900/40 z-[100]"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 w-full md:max-w-xl bg-natural-50 z-[110] flex flex-col md:border-l md:border-natural-200"
          >
          {/* Header */}
          <header className="h-20 border-b border-natural-200 flex items-center justify-between px-6 bg-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                <MessageSquare size={20} />
              </div>
              <h2 className="text-xl font-black text-natural-900 tracking-tight">Direct Messages</h2>
            </div>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-natural-100 rounded-full transition-colors text-natural-400"
            >
              <X size={24} />
            </button>
          </header>

          {/* Search */}
          <div className="p-6 bg-white border-b border-natural-100 italic">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-natural-300" size={18} />
              <input 
                type="text" 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full bg-natural-50 border-2 border-natural-100 rounded-2xl py-3 pl-12 pr-4 font-black text-sm text-natural-900 focus:border-primary transition-all outline-none"
              />
            </div>
          </div>

          {/* Chat List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-40 gap-4">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
                <p className="text-xs font-black text-muted uppercase tracking-widest">Loading Chats...</p>
              </div>
            ) : filteredChats.length > 0 ? (
              filteredChats.map((chat) => (
                <motion.div
                  key={chat.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white border-2 border-natural-100 p-4 rounded-3xl group hover:border-primary/30 hover:shadow-lg transition-all cursor-pointer flex items-center gap-4 relative overflow-hidden"
                  onClick={() => onSelectChat(chat)}
                >
                  <div className="w-14 h-14 bg-natural-100 rounded-2xl flex items-center justify-center group-hover:bg-primary/10 transition-colors shrink-0 overflow-hidden">
                    {chat.worker?.image ? (
                      <img src={chat.worker.image} alt={chat.worker.name} className="w-full h-full object-cover" />
                    ) : (
                      <MessageSquare size={24} className="text-natural-400 group-hover:text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-black text-natural-900 truncate mb-1">{chat.worker?.name || chat.title}</h3>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-muted uppercase">
                      <Clock size={12} />
                      <span>{formatRelativeTime(chat.updatedAt)}</span>
                      {chat.worker?.skill && <span>• {chat.worker.skill}</span>}
                    </div>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteChat(chat.id);
                    }}
                    className="p-3 text-natural-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                  >
                    <Trash2 size={18} />
                  </button>
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronRight size={20} className="text-primary" />
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-center p-12">
                <div className="w-16 h-16 bg-natural-100 text-natural-300 rounded-3xl flex items-center justify-center mb-4">
                  <MessageSquare size={32} />
                </div>
                <h3 className="font-black text-natural-900 mb-2">No Conversations</h3>
                <p className="text-sm text-muted font-black uppercase tracking-tight">Start a new chat with a local worker today!</p>
              </div>
            )}
          </div>
        </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
