import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, User, Phone, Briefcase, Plus, Trash2, Save } from 'lucide-react';
import { UserProfile, UserRole, AvailabilityStatus } from '../types';
import { updateProfile } from '../services/authService';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  userId: string;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose, profile, userId }) => {
  const [formData, setFormData] = useState<UserProfile>(profile);
  const [newSkill, setNewSkill] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFormData(profile);
  }, [profile]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateProfile(userId, formData);
      onClose();
    } catch (error) {
      console.error("Failed to update profile", error);
    } finally {
      setIsSaving(false);
    }
  };

  const addSkill = () => {
    if (newSkill.trim() && !formData.skills?.includes(newSkill.trim())) {
      setFormData({
        ...formData,
        skills: [...(formData.skills || []), newSkill.trim()]
      });
      setNewSkill('');
    }
  };

  const removeSkill = (skillToRemove: string) => {
    setFormData({
      ...formData,
      skills: formData.skills?.filter(s => s !== skillToRemove) || []
    });
  };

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
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-3xl shadow-2xl z-[310] overflow-hidden"
          >
            <div className="p-6 border-b border-natural-100 flex items-center justify-between bg-natural-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                  <User size={20} />
                </div>
                <h2 className="text-xl font-black text-natural-900 tracking-tight">Your Profile</h2>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-natural-200 rounded-full transition-colors text-natural-400">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              {/* Name */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-natural-400 uppercase tracking-widest pl-1">Display Name</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-natural-300" size={18} />
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-natural-50 border-2 border-natural-100 rounded-2xl py-3 pl-12 pr-4 font-bold text-natural-900 focus:border-primary transition-all outline-none"
                    placeholder="Your name"
                  />
                </div>
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-natural-400 uppercase tracking-widest pl-1">Phone Number</label>
                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-natural-300" size={18} />
                  <input
                    type="tel"
                    value={formData.phone || ''}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full bg-natural-50 border-2 border-natural-100 rounded-2xl py-3 pl-12 pr-4 font-bold text-natural-900 focus:border-primary transition-all outline-none"
                    placeholder="+1 234 567 890"
                  />
                </div>
              </div>

              {/* Role */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-natural-400 uppercase tracking-widest pl-1">I am a...</label>
                <div className="grid grid-cols-2 gap-3">
                  {(['user', 'worker'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      onClick={() => setFormData({ ...formData, role: r })}
                      className={`py-3 rounded-2xl border-2 font-black transition-all capitalize ${
                        formData.role === r 
                        ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20' 
                        : 'bg-natural-50 border-natural-100 text-natural-500 hover:border-natural-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Availability (only if worker) */}
              {formData.role === 'worker' && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-natural-400 uppercase tracking-widest pl-1">Availability Status</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['available', 'busy', 'offline'] as AvailabilityStatus[]).map((status) => (
                      <button
                        key={status}
                        onClick={() => setFormData({ ...formData, availability: status })}
                        className={`py-2 px-1 rounded-xl border-2 text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                          (formData.availability === status || (!formData.availability && status === 'available'))
                          ? status === 'available' ? 'bg-green-500 border-green-500 text-white shadow-lg shadow-green-500/20' :
                            status === 'busy' ? 'bg-amber-500 border-amber-500 text-white shadow-lg shadow-amber-500/20' :
                            'bg-natural-400 border-natural-400 text-white shadow-lg shadow-natural-400/20'
                          : 'bg-natural-50 border-natural-100 text-natural-500 hover:border-natural-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          (formData.availability === status || (!formData.availability && status === 'available'))
                          ? 'bg-white'
                          : status === 'available' ? 'bg-green-500' :
                            status === 'busy' ? 'bg-amber-500' :
                            'bg-natural-400'
                        }`} />
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Skills (only if worker) */}
              {formData.role === 'worker' && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-natural-400 uppercase tracking-widest pl-1">Skills & Services</label>
                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && addSkill()}
                      className="flex-1 bg-natural-50 border-2 border-natural-100 rounded-2xl py-3 px-4 font-bold text-natural-900 focus:border-primary transition-all outline-none"
                      placeholder="e.g. Plumbing, Delivery"
                    />
                    <button 
                      onClick={addSkill}
                      className="p-3 bg-primary text-white rounded-2xl hover:bg-primary-dark transition-colors"
                    >
                      <Plus size={24} />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.skills?.map((skill) => (
                      <div key={skill} className="flex items-center gap-2 bg-natural-100 text-natural-700 px-3 py-1.5 rounded-full text-sm font-bold animate-in fade-in zoom-in duration-200">
                        <span>{skill}</span>
                        <button onClick={() => removeSkill(skill)} className="text-natural-400 hover:text-red-500">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 bg-natural-50">
              <button
                onClick={handleSave}
                disabled={isSaving || !formData.name}
                className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:bg-primary-dark transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Save size={20} />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
