import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  ArrowLeft, Star, MapPin, Phone, ShieldCheck, 
  Clock, Calendar, MessageSquare, CheckCircle2,
  Briefcase, Image as ImageIcon, ThumbsUp, Sparkles,
  User as UserIcon, Award, Zap, Heart, Check
} from 'lucide-react';
import { Worker, Rating } from '../types';
import { subscribeToWorker, subscribeToRatings } from '../services/workerService';

interface WorkerProfileProps {
  worker: Worker;
  onBack: () => void;
  onMessage: (worker: Worker) => void;
  onCall: (worker: Worker) => void;
  onRate: (worker: Worker) => void;
}

export default function WorkerProfile({ worker: initialWorker, onBack, onMessage, onCall, onRate }: WorkerProfileProps) {
  const [worker, setWorker] = useState<Worker>(initialWorker);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Sync worker data in real-time
    const unsubWorker = subscribeToWorker(initialWorker.id, (updatedWorker) => {
      if (updatedWorker) setWorker(updatedWorker);
    });

    const unsubRatings = subscribeToRatings(initialWorker.id, (newRatings) => {
      setRatings(newRatings);
      setLoading(false);
    });

    return () => {
      unsubWorker();
      unsubRatings();
    };
  }, [initialWorker.id]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-end">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onBack}
        className="fixed inset-0 bg-natural-900/60 z-[200]" 
      />
      <motion.div 
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 200 }}
        className="relative w-full h-full max-w-2xl bg-natural-50 shadow-xl flex flex-col overflow-hidden z-[210] border-l border-white/10"
      >
        {/* Superior Header with Image Background */}
        <div className="relative h-[45vh] min-h-[350px] shrink-0">
          <img 
            src={worker.image} 
            alt={worker.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-natural-900 via-natural-900/20 to-transparent" />
          
          <div className="absolute top-8 left-8 right-8 flex justify-between items-center">
            <button 
              onClick={onBack}
              className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center border border-white/20 text-white hover:bg-white/30 transition-all shadow-xl"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="bg-white/20 px-4 py-2 rounded-2xl border border-white/20 flex items-center gap-2">
               <div className={`w-2 h-2 rounded-full ${
                worker.availability === 'available' || (!worker.availability && (worker as any).available) ? 'bg-green-500' : 'bg-amber-500'
               } animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]`} />
               <span className="text-[10px] font-black text-white uppercase tracking-[0.1em]">
                {worker.availability === 'available' || (!worker.availability && (worker as any).available) ? 'Live Now' : 'Busy'}
               </span>
            </div>
          </div>

          <div className="absolute bottom-10 left-8 right-8">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <h1 className="text-4xl font-display font-bold text-white tracking-tight leading-none">{worker.name}</h1>
                {worker.isVerified && (
                  <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center shadow-lg border border-white">
                    <ShieldCheck size={12} className="text-white" />
                  </div>
                )}
              </div>
              <div className="flex items-center gap-4">
                <p className="text-primary font-bold uppercase text-[10px] tracking-[0.2em]">{worker.skill}</p>
                <div className="flex items-center gap-1.5 text-accent">
                  <Star size={14} fill="currentColor" />
                  <span className="text-base font-bold">{worker.rating}</span>
                  <span className="text-[10px] font-medium text-white/60">({worker.totalRatings || 0} Reviews)</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-8 space-y-8">
          {/* Action Hub */}
          <div className="grid grid-cols-2 gap-3">
            <button 
              onClick={() => onMessage(worker)}
              className="flex items-center justify-center gap-2 bg-primary text-white py-4 rounded-xl font-bold uppercase text-[10px] tracking-widest shadow-lg shadow-primary/10 hover:shadow-primary/20 active:scale-[0.98] transition-all"
            >
              <MessageSquare size={16} />
              Message
            </button>
            <button 
              onClick={() => onCall(worker)}
              className="flex items-center justify-center gap-2 bg-white text-natural-900 border border-natural-200 py-4 rounded-xl font-bold uppercase text-[10px] tracking-widest hover:border-primary transition-all"
            >
              <Phone size={16} />
              Call Now
            </button>
          </div>

          {/* Work Summary */}
          <div className="grid grid-cols-3 gap-3 bg-white p-6 rounded-2xl border border-natural-100 shadow-sm text-center">
            <div className="flex flex-col items-center">
              <Award className="text-primary mb-1" size={20} />
              <p className="text-[9px] font-bold text-muted uppercase tracking-widest mb-0.5">Experience</p>
              <p className="text-sm font-black text-natural-900">{worker.jobsCompleted || 5} Finished</p>
            </div>
            <div className="flex flex-col items-center border-x border-natural-100">
              <Zap className="text-accent mb-1" size={20} />
              <p className="text-[9px] font-bold text-muted uppercase tracking-widest mb-0.5">Speed</p>
              <p className="text-sm font-black text-natural-900">{worker.responseTime || 'Quick'}</p>
            </div>
            <div className="flex flex-col items-center">
              <Heart className="text-red-500 mb-1" size={20} />
              <p className="text-[9px] font-bold text-muted uppercase tracking-widest mb-0.5">Rating</p>
              <p className="text-sm font-black text-natural-900">95% Top</p>
            </div>
          </div>

          {/* Intro */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <h3 className="text-[10px] font-bold text-natural-400 uppercase tracking-widest">A bit about me</h3>
              <div className="h-px bg-natural-200 flex-1" />
            </div>
            <div className="bg-white p-6 rounded-2xl border border-natural-100 font-medium text-natural-700 leading-relaxed text-sm">
              {worker.description || `Hi! I'm a professional ${worker.skill}. I work hard to provide great results for all my clients. Let's get started!`}
            </div>
          </section>

          {/* Verification Badge */}
          <section className="bg-natural-900 text-white p-6 rounded-2xl relative overflow-hidden">
            <div className="relative z-10 flex items-center justify-between gap-4">
              <div className="flex-1">
                <h4 className="text-sm font-bold mb-1 flex items-center gap-2">
                  <ShieldCheck size={16} className="text-primary" />
                  Verified Professional
                </h4>
                <p className="text-[11px] text-white/50 leading-relaxed">This worker has passed our safety and skill checks.</p>
              </div>
              <CheckCircle2 size={32} className="text-primary shrink-0" />
            </div>
          </section>

          {/* Photos */}
          {worker.gallery && worker.gallery.length > 0 && (
            <section>
              <div className="flex items-center gap-3 mb-6">
                <h3 className="text-[10px] font-bold text-natural-400 uppercase tracking-widest">Recent Work</h3>
                <div className="h-px bg-natural-200 flex-1" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {worker.gallery.map((img, idx) => (
                  <motion.div 
                    key={idx}
                    whileHover={{ scale: 1.02 }}
                    className="aspect-square rounded-xl overflow-hidden border border-natural-200 group relative"
                  >
                    <img src={img} alt="Work example" className="w-full h-full object-cover" />
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {/* Reviews */}
          <section className="pb-16">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-[10px] font-black text-natural-400 uppercase tracking-widest">Reviews</h3>
              <button 
                onClick={() => onRate(worker)}
                className="text-[10px] font-bold text-primary uppercase hover:underline"
              >
                Rate {worker.name.split(' ')[0]}
              </button>
            </div>

            {ratings.length > 0 ? (
              <div className="space-y-4">
                {ratings.map((rate) => (
                  <div key={rate.id} className="bg-white p-6 rounded-2xl border border-natural-100 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-natural-50 flex items-center justify-center border border-natural-100">
                          <UserIcon size={14} className="text-natural-400" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-natural-900">{rate.userName}</p>
                          <div className="flex gap-0.5 mt-0.5">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} size={8} fill={i < rate.score ? "currentColor" : "none"} className={i < rate.score ? "text-accent" : "text-natural-200"} />
                            ))}
                          </div>
                        </div>
                      </div>
                      <span className="text-[9px] font-bold text-muted uppercase">{new Date(rate.createdAt?.seconds * 1000 || Date.now()).toLocaleDateString()}</span>
                    </div>
                    <p className="text-sm text-natural-600 font-medium leading-relaxed italic">"{rate.comment}"</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-natural-200">
                <p className="text-xs text-natural-400 font-medium italic">No reviews yet. Be the first!</p>
              </div>
            )}
          </section>
        </div>
      </motion.div>
    </div>
  );
}
