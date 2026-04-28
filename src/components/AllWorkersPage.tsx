import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Users, Search, Star, MapPin, Phone, MessageSquare, Map as MapIcon, ChevronRight, Grid
} from 'lucide-react';
import { Worker } from '../types';
import { searchWorkers } from '../services/workerService';
import MapComponent from './MapComponent';

interface AllWorkersPageProps {
  isOpen: boolean;
  onClose: () => void;
  userLocation?: { lat: number, lng: number };
  userAreaName?: string;
  onSelectWorker: (worker: Worker) => void;
  onChatWorker: (worker: Worker) => void;
  onCallWorker: (worker: Worker) => void;
}

export const AllWorkersPage: React.FC<AllWorkersPageProps> = ({
  isOpen,
  onClose,
  userLocation,
  userAreaName,
  onSelectWorker,
  onChatWorker,
  onCallWorker
}) => {
  const [search, setSearch] = useState('');
  const [allWorkers, setAllWorkers] = useState<Worker[]>([]);
  const [filteredWorkers, setFilteredWorkers] = useState<Worker[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'near'>('near');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [selectedInMap, setSelectedInMap] = useState<Worker | null>(null);

  useEffect(() => {
    if (isOpen) {
      handleSearch('');
    }
  }, [isOpen]);

  useEffect(() => {
    applyFilters(allWorkers);
  }, [filterMode, allWorkers]);

  const handleSearch = async (query: string) => {
    setSearch(query);
    setIsLoading(true);
    const results = await searchWorkers(query, userLocation);
    setAllWorkers(results);
    setIsLoading(false);
  };

  const applyFilters = (data: Worker[]) => {
    let filtered = [...data];
    if (filterMode === 'near') {
      // Show only workers within 5km if user location is available
      filtered = filtered.filter(w => {
        if (w.distanceValue !== undefined) {
          return w.distanceValue <= 5; // 5km radius
        }
        return true; 
      });
      // Sort by distance for "near" mode
      filtered.sort((a, b) => (a.distanceValue || 999) - (b.distanceValue || 999));
    } else {
      // Default sort by rating for "all" mode
      filtered.sort((a, b) => b.rating - a.rating);
    }
    setFilteredWorkers(filtered);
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
                <Users size={20} />
              </div>
              <div>
                <h2 className="text-xl font-black text-natural-900 tracking-tight leading-tight">Expert Directory</h2>
                <p className="text-[10px] font-black uppercase text-muted tracking-widest">Find your service match</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-natural-100 rounded-full transition-colors text-natural-400"
            >
              <X size={24} />
            </button>
          </header>

          {/* Search & Toggle */}
          <div className="p-6 bg-white border-b border-natural-100 space-y-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-natural-300" size={18} />
              <input 
                type="text" 
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search by skill (e.g. plumber, driver)..."
                className="w-full bg-natural-50 border-2 border-natural-100 rounded-2xl py-3 pl-12 pr-4 font-black text-sm text-natural-900 focus:border-primary transition-all outline-none"
              />
            </div>

            <div className="flex bg-natural-100 p-1 rounded-xl">
              <button
                onClick={() => setFilterMode('near')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${
                  filterMode === 'near' 
                    ? 'bg-white text-primary shadow-sm' 
                    : 'text-muted hover:text-natural-700'
                }`}
              >
                <MapPin size={14} />
                Near Me
              </button>
              <button
                onClick={() => setFilterMode('all')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${
                  filterMode === 'all' 
                    ? 'bg-white text-primary shadow-sm' 
                    : 'text-muted hover:text-natural-700'
                }`}
              >
                <Users size={14} />
                All Workers
              </button>
            </div>

            <div className="flex bg-natural-100 p-1 rounded-xl">
              <button
                onClick={() => setViewMode('list')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${
                  viewMode === 'list' 
                    ? 'bg-white text-primary shadow-sm' 
                    : 'text-muted hover:text-natural-700'
                }`}
              >
                <Grid size={14} />
                List
              </button>
              <button
                onClick={() => setViewMode('map')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${
                  viewMode === 'map' 
                    ? 'bg-white text-primary shadow-sm' 
                    : 'text-muted hover:text-natural-700'
                }`}
              >
                <MapIcon size={14} />
                Map
              </button>
            </div>
          </div>

          {/* Worker List/Map */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-40 gap-4">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
                <p className="text-xs font-black text-muted uppercase tracking-widest animate-pulse">Scanning the Neighborhood...</p>
              </div>
            ) : viewMode === 'map' ? (
              <div className="h-full min-h-[400px] rounded-2xl overflow-hidden border-2 border-natural-100 shadow-inner bg-natural-100 relative">
                <MapComponent 
                   workers={filteredWorkers}
                   userLocation={userLocation}
                   userAreaName={userAreaName}
                   selectedWorker={selectedInMap}
                   onSelectWorker={setSelectedInMap}
                />
                
                {selectedInMap && (
                   <motion.div 
                    initial={{ y: 50, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    className="absolute bottom-4 left-4 right-4 bg-white p-4 rounded-2xl shadow-2xl border border-natural-200 z-10"
                   >
                     <div className="flex gap-3">
                        <img src={selectedInMap.image} className="w-12 h-12 rounded-2xl object-cover" />
                        <div className="flex-1 min-w-0">
                          <h4 className="font-black text-natural-900 truncate">{selectedInMap.name}</h4>
                          <p className="text-[10px] font-black uppercase text-muted tracking-tight truncate">{selectedInMap.skill}</p>
                        </div>
                        <div className="flex items-center gap-1 text-accent font-black text-sm">
                          <Star size={12} fill="currentColor" />
                          <span>{selectedInMap.rating}</span>
                        </div>
                     </div>
                     <div className="grid grid-cols-2 gap-2 mt-4">
                        <button 
                          onClick={() => onChatWorker(selectedInMap)}
                          className="bg-primary text-white py-2 rounded-xl text-[10px] font-black uppercase tracking-widest"
                        >
                          Chat Now
                        </button>
                        <button 
                          onClick={() => onSelectWorker(selectedInMap)}
                          className="bg-natural-100 text-natural-900 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest"
                        >
                          Full Profile
                        </button>
                     </div>
                   </motion.div>
                )}
              </div>
            ) : filteredWorkers.length > 0 ? (
              filteredWorkers.map((worker) => (
                <motion.div
                  key={worker.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white border-2 border-natural-100 p-5 rounded-2xl hover:border-primary/30 hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer group"
                  onClick={() => onSelectWorker(worker)}
                >
                  <div className="flex gap-4">
                    <div className="relative shrink-0">
                      <img 
                        src={worker.image} 
                        alt={worker.name} 
                        className="w-20 h-20 bg-natural-100 rounded-3xl object-cover shadow-sm group-hover:scale-105 transition-transform"
                      />
                      <div className={`absolute -bottom-1 -right-1 w-6 h-6 border-4 border-white rounded-full ${
                        worker.availability === 'available' || (!worker.availability && (worker as any).available) ? 'bg-green-500' : 
                        worker.availability === 'busy' ? 'bg-amber-500' : 'bg-natural-400'
                      }`} />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between mb-1">
                        <h3 className="font-black text-lg text-natural-900 group-hover:text-primary transition-colors truncate">{worker.name}</h3>
                        <div className="flex items-center gap-1 text-accent font-black text-sm bg-accent/5 px-2 py-0.5 rounded-full shrink-0">
                          <Star size={12} fill="currentColor" />
                          <span>{worker.rating}</span>
                        </div>
                      </div>
                      
                      <p className="text-xs text-muted font-black uppercase tracking-tight mb-3 truncate">
                        {worker.skill}
                        {worker.keywords && worker.keywords.length > 0 && (
                          <span className="ml-1 text-[10px] opacity-60">+ {worker.keywords.length} more</span>
                        )}
                      </p>
                      
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 text-[10px] font-bold text-natural-500 uppercase">
                          <MapPin size={12} className="text-primary" />
                          <span>{worker.distance}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-bold text-natural-500 uppercase">
                          <Users size={12} className="text-primary" />
                          <span>{worker.totalRatings || 0} reviews</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <button 
                      onClick={(e) => { e.stopPropagation(); onChatWorker(worker); }}
                      className="flex items-center justify-center gap-1.5 bg-primary/10 text-primary py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-white transition-all"
                    >
                      <MessageSquare size={14} />
                      Chat
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); onCallWorker(worker); }}
                      className="flex items-center justify-center gap-1.5 bg-primary/10 text-primary py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-primary hover:text-white transition-all"
                    >
                      <Phone size={14} />
                      Call
                    </button>
                    <button 
                      className="flex items-center justify-center gap-1.5 bg-natural-100 text-natural-500 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-natural-200 transition-all font-black"
                    >
                      Profile
                    </button>
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-center p-12">
                <div className="w-16 h-16 bg-natural-100 text-natural-300 rounded-3xl flex items-center justify-center mb-4">
                  <Search size={32} />
                </div>
                <h3 className="font-black text-natural-900 mb-2">No Professionals Found</h3>
                {filterMode === 'near' ? (
                  <p className="text-sm text-muted font-black uppercase tracking-tight">
                    We couldn't find anyone within 5km. <br/>
                    <button 
                      onClick={() => setFilterMode('all')}
                      className="text-primary hover:underline mt-2 cursor-pointer"
                    >
                      Try searching all workers
                    </button>
                  </p>
                ) : (
                  <p className="text-sm text-muted font-black uppercase tracking-tight">Try a different search term or category.</p>
                )}
              </div>
            )}
          </div>
        </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
