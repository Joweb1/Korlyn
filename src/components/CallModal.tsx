import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, MessageSquare, X, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { Worker } from '../types';

interface CallModalProps {
  worker: Worker;
  isOpen: boolean;
  onClose: () => void;
  onMessageInstead: () => void;
}

export default function CallModal({ worker, isOpen, onClose, onMessageInstead }: CallModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-natural-900/40 z-[300]"
        />
        
        <motion.div 
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden z-[310]"
        >
          <div className="p-8 pb-10">
            <div className="flex justify-between items-start mb-6">
              <div className="p-3 bg-primary/10 rounded-2xl">
                <Phone className="text-primary" size={28} />
              </div>
              <button 
                onClick={onClose}
                className="p-2 text-natural-400 hover:text-natural-900 transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <div className="mb-8">
              <h2 className="text-2xl font-black text-natural-900 tracking-tight mb-2">Connecting to {worker.name}</h2>
              <p className="text-natural-500 font-medium leading-relaxed">
                You are about to initiate a direct call. Korlyn connects you directly to ensure faster service.
              </p>
            </div>

            <div className="space-y-3 mb-8">
              <div className="flex items-center gap-3 p-3 bg-natural-50 rounded-2xl border border-natural-100">
                <CheckCircle2 className="text-green-500" size={20} />
                <span className="text-sm font-bold text-natural-700">Verified identity</span>
              </div>
              <div className="flex items-center gap-3 p-3 bg-natural-50 rounded-2xl border border-natural-100">
                <CheckCircle2 className="text-green-500" size={20} />
                <span className="text-sm font-bold text-natural-700">No connection fees</span>
              </div>
            </div>

            <div className="grid gap-3">
              <a 
                href={`tel:${worker.phone}`}
                className="flex items-center justify-center gap-3 w-full bg-primary text-white py-5 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] transition-all active:scale-95"
              >
                <Phone size={20} />
                Call Now
              </a>
              
              <button 
                onClick={() => {
                  onClose();
                  onMessageInstead();
                }}
                className="flex items-center justify-center gap-3 w-full bg-natural-100 text-natural-900 py-5 rounded-2xl font-black text-lg hover:bg-natural-200 transition-all active:scale-95"
              >
                <MessageSquare size={20} />
                Message Instead
              </button>
            </div>
            
            <p className="text-center mt-6 text-[10px] font-black uppercase tracking-widest text-natural-400">
              Direct connection via Korlyn Secure Bridge
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
