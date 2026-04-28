import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, MessageSquare, Users, Settings, LogOut, ChevronRight 
} from 'lucide-react';
import { UserProfile } from '../types';

interface ProfilePopoverProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLDivElement>;
  profile: UserProfile;
  unreadCount?: number;
  onViewProfile: () => void;
  onViewChats: () => void;
  onViewAllWorkers: () => void;
  onViewSettings: () => void;
  onLogout: () => void;
}

export const ProfilePopover: React.FC<ProfilePopoverProps> = ({
  isOpen,
  onClose,
  triggerRef,
  profile,
  unreadCount = 0,
  onViewProfile,
  onViewChats,
  onViewAllWorkers,
  onViewSettings,
  onLogout
}) => {
  // Get trigger position
  const [coords, setCoords] = React.useState({ top: 0, right: 0 });

  React.useEffect(() => {
    if (isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right
      });
    }
  }, [isOpen, triggerRef]);

  const content = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999]" style={{ pointerEvents: 'none' }}>
          {/* Backdrop/Overlay */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-natural-900/40 cursor-default" 
            style={{ pointerEvents: 'auto' }}
            onClick={onClose}
          />
          
          {/* Menu Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            style={{ 
              position: 'fixed',
              top: `${coords.top}px`,
              right: `${coords.right}px`,
              transformOrigin: 'top right',
              pointerEvents: 'auto'
            }}
            className="w-72 bg-white rounded-2xl shadow-xl border border-natural-100 overflow-hidden"
          >
            {/* User Header */}
            <div className="p-6 border-b border-natural-50 bg-gradient-to-br from-white to-natural-50">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-primary rounded-xl flex items-center justify-center text-white font-black text-2xl shadow-xl shadow-primary/30">
                  {profile.name[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-natural-900 leading-tight truncate text-lg tracking-tight">{profile.name}</h3>
                  <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em] mt-0.5">
                    {profile.role === 'worker' ? (profile.skills?.[0] || (profile as any).skill || 'Professional') : profile.role}
                  </p>
                </div>
              </div>
            </div>

            {/* Menu Items */}
            <div className="p-3 space-y-1">
              <button 
                onClick={() => { onViewProfile(); onClose(); }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-natural-50 text-natural-700 transition-all group hover:translate-x-1"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-natural-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                    <User size={18} />
                  </div>
                  <span className="text-sm font-black tracking-tight">View Profile</span>
                </div>
                <ChevronRight size={14} className="text-natural-300 group-hover:text-primary transition-colors" />
              </button>

              <button 
                onClick={() => { onViewChats(); onClose(); }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-natural-50 text-natural-700 transition-all group hover:translate-x-1"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-natural-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all shadow-sm relative">
                    <MessageSquare size={18} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[9px] font-black flex items-center justify-center rounded-full border-2 border-white">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                  <span className="text-sm font-black tracking-tight">Messages</span>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && <span className="text-[9px] font-black text-red-500 uppercase tracking-tighter">{unreadCount} New</span>}
                  <ChevronRight size={14} className="text-natural-300 group-hover:text-primary transition-colors" />
                </div>
              </button>

              <button 
                onClick={() => { onViewAllWorkers(); onClose(); }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-natural-50 text-natural-700 transition-all group hover:translate-x-1"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-natural-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                    <Users size={18} />
                  </div>
                  <span className="text-sm font-black tracking-tight">Nearby Workers</span>
                </div>
                <ChevronRight size={14} className="text-natural-300 group-hover:text-primary transition-colors" />
              </button>

              <div className="my-3 border-t border-natural-50" />

              <button 
                onClick={() => { onViewSettings(); onClose(); }}
                className="w-full flex items-center gap-4 p-3.5 rounded-2xl hover:bg-natural-50 text-natural-700 transition-all group hover:translate-x-1"
              >
                <div className="w-10 h-10 rounded-xl bg-natural-50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                  <Settings size={18} />
                </div>
                <span className="text-sm font-black tracking-tight">Settings</span>
              </button>
            </div>
            
            <div className="p-4 bg-natural-50 flex items-center justify-center">
              <p className="text-[9px] font-black text-muted uppercase tracking-[0.3em]">Korlyn v1.2</p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(content, document.body);
};

