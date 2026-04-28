import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Star, Sparkles, Send, Bot, ThumbsUp, Trash2 } from 'lucide-react';
import { Worker, Rating } from '../types';
import { submitRating } from '../services/workerService';
import { analyzeRating } from '../services/geminiService';

interface RatingModalProps {
  worker: Worker;
  userName: string;
  userId: string;
  onClose: () => void;
}

export default function RatingModal({ worker, userName, userId, onClose }: RatingModalProps) {
  const [mode, setMode] = useState<'standard' | 'ai'>('standard');
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // AI States
  const [aiMessage, setAiMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'model', text: string}[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await submitRating({
        workerId: worker.id,
        userId: userId,
        userName: userName,
        score: score,
        comment: comment,
        aiNotes: aiAnalysis || ''
      });
      onClose();
    } catch (error) {
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAiChat = async () => {
    if (!aiMessage.trim()) return;
    
    const newUserMsg = { role: 'user' as const, text: aiMessage };
    const updatedHistory = [...chatHistory, newUserMsg];
    setChatHistory(updatedHistory);
    setAiMessage('');
    setIsAiLoading(true);

    try {
      const result = await analyzeRating(worker, updatedHistory);
      
      setChatHistory(prev => [...prev, { role: 'model', text: result.text }]);

      if (result.score && result.summary) {
        setScore(result.score);
        setAiAnalysis(result.summary);
        setComment(prev => prev || result.summary || '');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 bg-natural-900/40 z-[300] flex items-end sm:items-center justify-center p-4"
    >
      <motion.div 
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-lg rounded-2xl overflow-hidden flex flex-col max-h-[90vh] z-[310]"
      >
        {/* Header */}
        <div className="p-6 border-b border-natural-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center">
              <Star size={20} className="text-primary" fill="currentColor" />
            </div>
            <div>
              <h2 className="font-black text-natural-900 leading-tight">Rate Service</h2>
              <p className="text-xs text-muted font-bold uppercase">{worker.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 bg-natural-100 rounded-full text-natural-400">
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex p-1 bg-natural-100 m-6 rounded-2xl">
          <button 
            onClick={() => setMode('standard')}
            className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${mode === 'standard' ? 'bg-white text-natural-900 shadow-sm' : 'text-muted'}`}
          >
            Quick Rating
          </button>
          <button 
            onClick={() => {
              setMode('ai');
              if (chatHistory.length === 0) {
                setChatHistory([{ role: 'model', text: `Hi ${userName}! I'm here to help you rate ${worker.name}. How was your experience with their ${worker.skill} service?` }]);
              }
            }}
            className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${mode === 'ai' ? 'bg-white text-primary shadow-sm' : 'text-muted'}`}
          >
            <Sparkles size={14} />
            AI Assisted
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {mode === 'standard' ? (
            <div className="space-y-8 py-4">
              <div className="flex justify-center gap-3">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button 
                    key={s} 
                    onClick={() => setScore(s)}
                    className="transition-transform active:scale-90"
                  >
                    <Star 
                      size={40} 
                      className={s <= score ? 'text-accent' : 'text-natural-200'} 
                      fill={s <= score ? 'currentColor' : 'none'}
                    />
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-muted tracking-widest">Your Feedback</label>
                <textarea 
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell us about the service..."
                  className="w-full bg-natural-50 border-2 border-natural-100 rounded-2xl p-5 min-h-[140px] focus:border-primary outline-none transition-all font-medium"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col h-full min-h-[400px]">
              <div className="flex-1 space-y-4 mb-4">
                {chatHistory.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] p-4 rounded-2xl ${msg.role === 'user' ? 'bg-primary text-white' : 'bg-natural-100 text-natural-900'}`}>
                      <p className="text-sm font-medium">{msg.text}</p>
                    </div>
                  </div>
                ))}
                {isAiLoading && (
                  <div className="flex justify-start">
                    <div className="bg-natural-100 p-4 rounded-2xl flex gap-2">
                      <div className="w-2 h-2 bg-natural-400 rounded-full animate-bounce" />
                      <div className="w-2 h-2 bg-natural-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                      <div className="w-2 h-2 bg-natural-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                )}
                {aiAnalysis && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-green-50 border-2 border-green-100 p-4 rounded-2xl"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black text-green-600 uppercase">AI Assessment</span>
                      <div className="flex items-center gap-1">
                        <Star size={10} className="text-accent" fill="currentColor" />
                        <span className="text-xs font-black">{score}/5</span>
                      </div>
                    </div>
                    <p className="text-xs text-green-700 font-medium italic">{aiAnalysis}</p>
                  </motion.div>
                )}
              </div>
              <div className="sticky bottom-0 bg-white pt-2 flex gap-2">
                <input 
                  value={aiMessage}
                  onChange={(e) => setAiMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAiChat()}
                  placeholder="Answer AI's question..."
                  className="flex-1 bg-natural-50 border-2 border-natural-100 rounded-2xl px-4 py-3 outline-none focus:border-primary transition-all text-sm font-medium"
                />
                <button 
                  onClick={handleAiChat}
                  disabled={isAiLoading || !aiMessage.trim()}
                  className="w-12 h-12 bg-primary text-white rounded-2xl flex items-center justify-center disabled:opacity-50"
                >
                  <Send size={20} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-natural-100 bg-natural-50/50">
          <button 
            onClick={handleSubmit}
            disabled={isSubmitting || score === 0}
            className="w-full bg-primary text-white py-4 rounded-2xl font-black uppercase tracking-[0.2em] shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting...' : 'Confirm Rating'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
