import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Settings, RefreshCw, LogOut, Shield, Bell, HelpCircle } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClearHistory: () => void;
  onLogout: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, 
  onClose, 
  onClearHistory, 
  onLogout 
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-natural-900/40 z-[300]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm bg-white rounded-3xl shadow-2xl z-[310] overflow-hidden"
          >
            <div className="p-6 border-b border-natural-100 flex items-center justify-between bg-natural-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-natural-200 rounded-xl flex items-center justify-center text-natural-600">
                  <Settings size={20} />
                </div>
                <h2 className="text-xl font-black text-natural-900 tracking-tight">Settings</h2>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-natural-200 rounded-full transition-colors text-natural-400">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-2">
              <label className="text-[10px] font-black text-natural-400 uppercase tracking-widest pl-1">Actions</label>
              
              <button 
                onClick={() => {
                  onClearHistory();
                  onClose();
                }}
                className="w-full flex items-center gap-4 p-4 rounded-2xl hover:bg-red-50 hover:text-red-600 transition-all text-natural-600 group"
              >
                <div className="w-10 h-10 rounded-xl bg-natural-100 flex items-center justify-center group-hover:bg-red-100 transition-colors">
                  <RefreshCw size={20} />
                </div>
                <div className="text-left">
                  <div className="font-black text-sm">Clear Chat History</div>
                  <div className="text-[10px] opacity-70">Start a fresh conversation</div>
                </div>
              </button>

              <button 
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="w-full flex items-center gap-4 p-4 rounded-2xl hover:bg-natural-100 transition-all text-natural-600"
              >
                <div className="w-10 h-10 rounded-xl bg-natural-100 flex items-center justify-center">
                  <LogOut size={20} />
                </div>
                <div className="text-left">
                  <div className="font-black text-sm text-red-500">Sign Out</div>
                  <div className="text-[10px] opacity-70">Logout of your account</div>
                </div>
              </button>

              <div className="pt-4 mt-4 border-t border-natural-100 space-y-2">
                <label className="text-[10px] font-black text-natural-400 uppercase tracking-widest pl-1">System</label>
                
                <div className="flex items-center gap-4 p-4 rounded-2xl opacity-50 cursor-not-allowed">
                  <div className="w-10 h-10 rounded-xl bg-natural-100 flex items-center justify-center">
                    <Shield size={20} />
                  </div>
                  <div className="text-left">
                    <div className="font-black text-sm">Privacy & Security</div>
                  </div>
                </div>

                <div className="flex items-center gap-4 p-4 rounded-2xl opacity-50 cursor-not-allowed">
                  <div className="w-10 h-10 rounded-xl bg-natural-100 flex items-center justify-center">
                    <Bell size={20} />
                  </div>
                  <div className="text-left">
                    <div className="font-black text-sm">Notifications</div>
                  </div>
                </div>

                <div className="flex items-center gap-4 p-4 rounded-2xl opacity-50 cursor-not-allowed">
                  <div className="w-10 h-10 rounded-xl bg-natural-100 flex items-center justify-center">
                    <HelpCircle size={20} />
                  </div>
                  <div className="text-left">
                    <div className="font-black text-sm">Help & Support</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="p-4 text-center bg-natural-50 border-t border-natural-100">
              <span className="text-[10px] font-black text-natural-300 uppercase">Version 2.4.0 • Local Edition</span>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
