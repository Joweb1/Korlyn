import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, User, Phone, Briefcase, MapPin, Calendar, Edit3, Star, Sparkles,
  ShieldCheck, ArrowRight, Award, Zap, Heart
} from 'lucide-react';
import { UserProfile } from '../types';

interface FullProfilePageProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onEdit: () => void;
}

export const FullProfilePage: React.FC<FullProfilePageProps> = ({
  isOpen,
  onClose,
  profile,
  onEdit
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
            className="fixed inset-0 bg-natural-900/60 z-[100]"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed inset-y-0 right-0 w-full md:max-w-xl bg-white z-[110] flex flex-col shadow-xl overflow-hidden"
          >
            {/* Elegant Header */}
            <div className="absolute top-6 right-6 z-[120]">
              <button 
                onClick={onClose}
                className="w-10 h-10 bg-natural-900/10 text-white rounded-full flex items-center justify-center hover:bg-natural-900/20 transition-all border border-white/20"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden pb-12">
              {/* Cover & Avatar Section */}
              <div className="relative">
                <div className="h-48 bg-natural-900 overflow-hidden relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-accent/20" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Sparkles size={120} className="text-white/5 rotate-12" />
                  </div>
                </div>

                <div className="px-8 -mt-16 relative z-10 flex flex-col items-center text-center">
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="w-32 h-32 rounded-3xl bg-white p-2 shadow-xl"
                  >
                    <div className="w-full h-full bg-natural-50 rounded-2xl flex items-center justify-center text-primary text-4xl font-display font-bold shadow-inner border border-natural-100">
                      {profile.name[0].toUpperCase()}
                    </div>
                  </motion.div>

                  <div className="mt-4">
                    <h1 className="text-3xl font-display font-bold text-natural-900 tracking-tight">{profile.name}</h1>
                    <div className="flex items-center justify-center gap-2 mt-2">
                       <span className="px-3 py-1 bg-natural-900 text-white rounded-full text-[9px] font-black uppercase tracking-[0.2em]">
                        {profile.role}
                      </span>
                      <div className="flex items-center gap-1 text-accent">
                        <Star size={12} fill="currentColor" />
                        <span className="text-xs font-black">4.9 Platinum Partner</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Stats Grid */}
              <div className="px-8 mt-10 grid grid-cols-3 gap-3">
                {[
                  { icon: <Zap size={14} />, label: 'Active', value: 'Jobs' },
                  { icon: <Award size={14} />, label: 'Top 1%', value: 'Rating' },
                  { icon: <Heart size={14} />, label: 'Verified', value: 'Status' }
                ].map((stat, i) => (
                  <div key={i} className="bg-natural-50 p-4 rounded-2xl border border-natural-100 text-center shadow-sm">
                    <div className="w-8 h-8 rounded-xl bg-white shadow-sm flex items-center justify-center text-primary mx-auto mb-2 border border-natural-100">
                      {stat.icon}
                    </div>
                    <p className="text-[10px] font-black text-muted uppercase tracking-widest mb-0.5">{stat.label}</p>
                    <p className="text-xs font-bold text-natural-900">{stat.value}</p>
                  </div>
                ))}
              </div>

              {/* Information Sections */}
              <div className="px-8 mt-10 space-y-10">
                {/* About */}
                <section>
                  <div className="flex items-center justify-between mb-4 px-1">
                    <h3 className="text-[11px] font-black text-natural-900 uppercase tracking-[0.2em]">About Me</h3>
                    <div className="h-px bg-natural-100 flex-1 ml-4" />
                  </div>
                  <div className="prose prose-sm text-natural-600 font-medium leading-relaxed">
                    {profile.description || "I'm dedicated to providing high-quality work and ensuring customer satisfaction."}
                  </div>
                </section>

                {/* Contact & Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="group bg-white p-5 rounded-2xl border border-natural-100 hover:border-primary transition-all shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-natural-50 flex items-center justify-center text-natural-900 group-hover:bg-primary group-hover:text-white transition-all">
                      <Phone size={20} />
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-muted uppercase tracking-widest leading-none mb-1.5">Phone Number</p>
                      <p className="font-bold text-natural-900 text-sm">{profile.phone || 'Not Shared'}</p>
                    </div>
                  </div>

                  <div className="group bg-white p-5 rounded-2xl border border-natural-100 hover:border-primary transition-all shadow-sm flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-natural-50 flex items-center justify-center text-natural-900 group-hover:bg-primary group-hover:text-white transition-all">
                      <MapPin size={20} />
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-muted uppercase tracking-widest leading-none mb-1.5">Locality</p>
                      <p className="font-bold text-natural-900 text-sm">{profile.locationName || 'Unknown Region'}</p>
                    </div>
                  </div>
                </div>

                {/* Skills Visualized */}
                {profile.skills && profile.skills.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between mb-4 px-1">
                      <h3 className="text-[11px] font-black text-natural-900 uppercase tracking-[0.2em]">My Skills</h3>
                      <div className="h-px bg-natural-100 flex-1 ml-4" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {profile.skills.map((skill) => (
                        <div key={skill} className="px-5 py-3 bg-white border border-natural-200 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm hover:translate-y-[-2px] transition-all flex items-center gap-2">
                          <Zap size={10} className="text-primary" />
                          {skill}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Account Details / Trust */}
                <section>
                  <div className="bg-natural-900 text-white p-8 rounded-3xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                      <ShieldCheck size={100} />
                    </div>
                    <div className="relative z-10">
                      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/50 mb-4">Verification</p>
                      <div className="space-y-4">
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-white/60">Profile Status</span>
                          <span className="flex items-center gap-1 font-bold">Verified <ShieldCheck size={14} className="text-primary" /></span>
                        </div>
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-white/60">Identity Check</span>
                          <span className="font-bold">Passed</span>
                        </div>
                        <button 
                          onClick={onEdit}
                          className="w-full mt-4 bg-white text-natural-900 py-4 rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-natural-100 transition-all"
                        >
                          <Edit3 size={14} />
                          Edit Profile
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
