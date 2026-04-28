import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, Search, Wrench, Phone, Camera, MapPin, 
  ChevronRight, RefreshCw, MessageSquare, Layout, ShieldCheck, 
  Send, Sparkles, Mic, MicOff
} from 'lucide-react';
import { OnboardingStep, OnboardingMode, OnboardingData, UserRole } from '../types';
import { generateServiceKeywords, suggestSkillTitle } from '../services/geminiService';
import { getReverseGeocoding } from '../services/workerService';

interface OnboardingManagerProps {
  onComplete: (data: OnboardingData) => void;
  initialLocation?: { lat: number; lng: number };
}

const STEPS: OnboardingStep[] = ['name', 'role', 'phone', 'description', 'skill', 'image', 'location'];

export default function OnboardingManager({ onComplete, initialLocation }: OnboardingManagerProps) {
  const [mode, setMode] = useState<OnboardingMode>('form');
  const [currentStep, setCurrentStep] = useState<OnboardingStep>('name');
  const [isGenerating, setIsGenerating] = useState(false);
  const [data, setData] = useState<OnboardingData>({
    name: '',
    role: null,
    phone: '',
    skill: '',
    description: '',
    keywords: [],
    imageUrl: '',
    location: initialLocation || null,
    locationName: '',
  });

  const [chatMessages, setChatMessages] = useState<{ text: string, sender: 'bot' | 'user' }[]>([
    { text: "Welcome to Korlyn! I'm here to help you get set up. What's your name?", sender: 'bot' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Attempt to get location name for initial location if provided
    if (initialLocation) {
      getReverseGeocoding(initialLocation.lat, initialLocation.lng).then(name => {
        setData(prev => ({ ...prev, locationName: name }));
      });
    }
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const getNextStep = (step: OnboardingStep): OnboardingStep | 'completed' => {
    const index = STEPS.indexOf(step);
    if (index === -1) return 'completed';
    
    let nextIndex = index + 1;
    let nextStep = STEPS[nextIndex];

    // Skip worker-specific steps if user is not a worker
    if (data.role !== 'worker' && (nextStep === 'skill' || nextStep === 'image' || nextStep === 'description')) {
      while (nextStep === 'skill' || nextStep === 'image' || nextStep === 'description') {
        nextIndex++;
        nextStep = STEPS[nextIndex];
      }
    }

    return nextStep || 'completed';
  };

  const handleNext = async (updatedData: Partial<OnboardingData>) => {
    const newData = { ...data, ...updatedData };
    setData(newData);

    // AI Keyword generation logic when description is provided
    if (updatedData.description && newData.role === 'worker') {
      setIsGenerating(true);
      const [keywords, suggestedSkill] = await Promise.all([
        generateServiceKeywords(updatedData.description),
        suggestSkillTitle(updatedData.description)
      ]);
      newData.keywords = keywords;
      newData.skill = suggestedSkill;
      setData(prev => ({ ...prev, keywords, skill: suggestedSkill }));
      setIsGenerating(false);
      
      if (mode === 'chat') {
        setChatMessages(prev => [...prev, { text: `That sounds great! Based on your description, I've categorized you as a **${suggestedSkill}**. Does that sound right, or would you like to use a different title?`, sender: 'bot' }]);
      }
    }
    
    const next = getNextStep(currentStep);
    if (next === 'completed') {
      onComplete(newData);
    } else {
      setCurrentStep(next);
      // Synchronize chat if needed
      if (mode === 'chat') {
        addBotMessageForStep(next, newData);
      }
    }
  };

  const addBotMessageForStep = (step: OnboardingStep, currentData: OnboardingData) => {
    let text = "";
    switch (step) {
      case 'role': text = `Nice to meet you, ${currentData.name}! Will you be using Korlyn to find services, or do you provide them?`; break;
      case 'phone': text = "Great. Can I get a phone number for your profile?"; break;
      case 'description': text = "Tell me a bit about what you do. What services do you offer? Be as descriptive as you like!"; break;
      case 'skill': text = "Got it! And what's the primary title for your skill (e.g. Plumber, Electrician)?"; break;
      case 'image': text = "Almost there! Could you upload a professional profile picture?"; break;
      case 'location': text = "Final step: I need your location to find nearby connections."; break;
    }
    if (text) {
      setChatMessages(prev => [...prev, { text, sender: 'bot' }]);
    }
  };

  const [isListening, setIsListening] = useState(false);

  const toggleListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setChatMessages(prev => [...prev, { text: "Voice recognition is not supported in your browser.", sender: 'bot' }]);
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setChatInput(transcript);
      setIsListening(false);
    };

    recognition.start();
  };

  const handleChatSubmit = async () => {
    const rawInput = chatInput.trim();
    if (!rawInput || rawInput.length < 1) return;
    
    // Comprehensive validation for name
    if (currentStep === 'name' && (rawInput.length < 2 || !/^[a-zA-Z\s]+$/.test(rawInput))) {
      setChatMessages(prev => [...prev, { text: "Please provide a valid name (letters only, at least 2 characters).", sender: 'bot' }]);
      return;
    }

    // Validation for phone
    if (currentStep === 'phone' && !/^\+?[0-9\s\-()]{7,20}$/.test(rawInput)) {
      setChatMessages(prev => [...prev, { text: "Please enter a valid phone number.", sender: "bot" }]);
      return;
    }
    
    const input = rawInput;
    setChatMessages(prev => [...prev, { text: input, sender: 'user' }]);
    setChatInput('');

    // Logic to update state based on current step
    let updatedData: Partial<OnboardingData> = {};
    let valid = true;

    switch (currentStep) {
      case 'name':
        updatedData.name = input;
        break;
      case 'role':
        const lowerInput = input.toLowerCase();
        if (lowerInput.includes('user') || lowerInput.includes('find') || lowerInput.includes('hire')) {
          updatedData.role = 'user';
        } else if (lowerInput.includes('worker') || lowerInput.includes('provide') || lowerInput.includes('pro')) {
          updatedData.role = 'worker';
        } else {
          setChatMessages(prev => [...prev, { text: "I didn't quite get that. Will you be finding services (User) or providing them (Worker)?", sender: 'bot' }]);
          valid = false;
        }
        break;
      case 'phone':
        updatedData.phone = input;
        break;
      case 'description':
        updatedData.description = input;
        // If they provide description, we can try to guess their skill
        break;
      case 'skill':
        updatedData.skill = input;
        break;
      case 'image':
        updatedData.imageUrl = "https://images.unsplash.com/photo-1521791136064-7986c29596ba?w=400&h=400&fit=crop";
        setChatMessages(prev => [...prev, { text: "Got it, I'll use a placeholder for now.", sender: 'bot' }]);
        break;
      case 'location':
        break;
    }

    if (valid) {
      await handleNext(updatedData);
    }
  };

  return (
    <div className="h-screen bg-natural-50 flex flex-col max-w-2xl mx-auto border-x border-natural-300 shadow-2xl relative">
      {/* Top Toggle */}
      <div className="p-4 bg-white border-b border-natural-300 flex items-center justify-between z-10">
        <div className="flex bg-natural-100 p-1 rounded-xl">
          <button 
            onClick={() => setMode('form')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              mode === 'form' ? 'bg-white shadow text-primary' : 'text-muted'
            }`}
          >
            <Layout size={14} />
            Form Mode
          </button>
          <button 
            onClick={() => {
              setMode('chat');
              // If switching to chat, ensure bot has asked current question
              if (chatMessages.length === 0 || STEPS.indexOf(currentStep) >= chatMessages.filter(m => m.sender === 'bot').length) {
                 addBotMessageForStep(currentStep, data);
              }
            }}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              mode === 'chat' ? 'bg-white shadow text-primary' : 'text-muted'
            }`}
          >
            <MessageSquare size={14} />
            Chat Mode
          </button>
        </div>
        <div className="text-[10px] uppercase tracking-widest font-black text-primary/40">
          Korlyn Onboarding
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1 bg-natural-200 w-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${(STEPS.indexOf(currentStep) / STEPS.length) * 100}%` }}
          className="h-full bg-primary"
        />
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden relative flex flex-col">
        <AnimatePresence mode="wait">
          {mode === 'form' ? (
            <motion.div 
              key="form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex-1 p-8 overflow-y-auto"
            >
              {currentStep === 'name' && (
                <div className="space-y-6">
                  <header>
                    <h1 className="text-3xl font-black text-natural-900 leading-tight">What's your name?</h1>
                    <p className="text-muted mt-2">Let's start with how people should call you.</p>
                  </header>
                  <div className="relative group">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-primary transition-colors" size={20} />
                    <input 
                      autoFocus
                      type="text" 
                      value={data.name}
                      onChange={(e) => setData({...data, name: e.target.value})}
                      placeholder="John Doe"
                      className="w-full pl-12 pr-4 py-4 rounded-2xl border-2 border-natural-300 focus:border-primary outline-none text-lg font-medium transition-all"
                    />
                  </div>
                  <button 
                    disabled={!data.name.trim()}
                    onClick={() => handleNext({})}
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    Continue
                  </button>
                </div>
              )}

              {currentStep === 'role' && (
                <div className="space-y-6">
                  <header>
                    <h1 className="text-3xl font-black text-natural-900 leading-tight">Identify your goal</h1>
                    <p className="text-muted mt-2 text-balance">How do you plan to use the Korlyn network today?</p>
                  </header>
                  <div className="grid gap-4">
                    <button 
                      onClick={() => handleNext({ role: 'user' })}
                      className="p-6 rounded-3xl border-2 border-natural-300 bg-white hover:border-primary transition-all text-left flex items-center gap-4 group"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all">
                        <Search size={32} />
                      </div>
                      <div>
                        <h3 className="font-black text-xl text-natural-900">I need services</h3>
                        <p className="text-sm text-muted">Find local experts instantly.</p>
                      </div>
                    </button>
                    <button 
                      onClick={() => handleNext({ role: 'worker' })}
                      className="p-6 rounded-3xl border-2 border-natural-300 bg-white hover:border-accent transition-all text-left flex items-center gap-4 group"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-accent/10 flex items-center justify-center text-accent group-hover:bg-accent group-hover:text-white transition-all">
                        <Wrench size={32} />
                      </div>
                      <div>
                        <h3 className="font-black text-xl text-natural-900">I provide services</h3>
                        <p className="text-sm text-muted">Register your skills & get jobs.</p>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {currentStep === 'phone' && (
                <div className="space-y-6">
                  <header>
                    <h1 className="text-3xl font-black text-natural-900 leading-tight">Phone number</h1>
                    <p className="text-muted mt-2">Required for secure verification and instant contact.</p>
                  </header>
                  <div className="relative group">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-primary transition-colors" size={20} />
                    <input 
                      autoFocus
                      type="tel" 
                      value={data.phone}
                      onChange={(e) => setData({...data, phone: e.target.value})}
                      placeholder="+1 (555) 000-0000"
                      className="w-full pl-12 pr-4 py-4 rounded-2xl border-2 border-natural-300 focus:border-primary outline-none text-lg font-medium transition-all"
                    />
                  </div>
                  <button 
                    disabled={!data.phone.trim()}
                    onClick={() => handleNext({})}
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    Continue
                  </button>
                </div>
              )}

              {currentStep === 'description' && (
                <div className="space-y-6">
                  <header>
                    <h1 className="text-3xl font-black text-natural-900 leading-tight">Describe what you do</h1>
                    <p className="text-muted mt-2">Our AI will generate search keywords based on your description.</p>
                  </header>
                  <div className="relative">
                    <textarea 
                      autoFocus
                      value={data.description}
                      onChange={(e) => setData({...data, description: e.target.value})}
                      placeholder="e.g. I am a licensed plumber specializing in emergency repairs, pipe leak detection, and bathroom installations. I have 10 years experience and work on weekends."
                      className="w-full px-6 py-4 rounded-2xl border-2 border-natural-300 focus:border-primary outline-none text-lg font-medium transition-all min-h-[150px] resize-none"
                    />
                    {isGenerating && (
                      <div className="absolute inset-0 bg-white/60 flex flex-col items-center justify-center rounded-2xl">
                        <Sparkles className="text-primary animate-pulse mb-2" size={32} />
                        <span className="text-xs font-black text-primary uppercase tracking-widest">AI Generating Keywords...</span>
                      </div>
                    )}
                  </div>
                  <button 
                    disabled={!data.description.trim() || isGenerating}
                    onClick={() => handleNext({ description: data.description })}
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isGenerating ? 'Please wait...' : 'Continue'}
                  </button>
                </div>
              )}

              {currentStep === 'skill' && (
                <div className="space-y-6">
                   <header>
                    <h1 className="text-3xl font-black text-natural-900 leading-tight">What do you do?</h1>
                    <p className="text-muted mt-2">Enter your primary skill (e.g. Plumber, Electrician).</p>
                  </header>
                  <input 
                    autoFocus
                    type="text" 
                    value={data.skill}
                    onChange={(e) => setData({...data, skill: e.target.value})}
                    placeholder="Electrician"
                    className="w-full px-6 py-4 rounded-2xl border-2 border-natural-300 focus:border-primary outline-none text-lg font-medium transition-all"
                  />
                  <button 
                    disabled={!data.skill.trim()}
                    onClick={() => handleNext({})}
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    Continue
                  </button>
                </div>
              )}

              {currentStep === 'image' && (
                <div className="space-y-6">
                  <header>
                    <h1 className="text-3xl font-black text-natural-900 leading-tight">Professional Photo</h1>
                    <p className="text-muted mt-2">Trust is key. Professional photos get 3x more jobs.</p>
                  </header>
                  <div className="flex flex-col items-center gap-6 py-8">
                    <div className="w-40 h-40 rounded-full bg-natural-200 border-4 border-white shadow-xl overflow-hidden flex items-center justify-center relative group">
                      {data.imageUrl ? (
                        <img src={data.imageUrl} className="w-full h-full object-cover" />
                      ) : (
                        <Camera size={48} className="text-muted" />
                      )}
                      <button 
                        onClick={() => setData({...data, imageUrl: "https://images.unsplash.com/photo-1521791136064-7986c29596ba?w=400&h=400&fit=crop"})}
                        className="absolute inset-0 bg-primary/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-bold"
                      >
                        Upload
                      </button>
                    </div>
                  </div>
                  <button 
                    disabled={!data.imageUrl}
                    onClick={() => handleNext({})}
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    Continue
                  </button>
                  <button 
                    onClick={() => handleNext({ imageUrl: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=200&h=200&fit=crop' })}
                    className="w-full text-muted font-bold text-sm"
                  >
                    Skip for now
                  </button>
                </div>
              )}

              {currentStep === 'location' && (
                <div className="space-y-6">
                  <header>
                    <h1 className="text-3xl font-black text-natural-900 leading-tight">Final Step</h1>
                    <p className="text-muted mt-2">Korlyn uses GPS to find professionals near your current position.</p>
                  </header>
                  <div className="p-8 bg-primary/5 rounded-3xl border-2 border-primary/20 flex flex-col items-center gap-6 text-center">
                    <div className="w-20 h-20 rounded-full bg-primary text-white flex items-center justify-center animate-pulse">
                      <MapPin size={40} />
                    </div>
                    <div>
                      <h4 className="font-black text-xl text-primary">Precise Location</h4>
                      <p className="text-muted text-sm mt-1 max-w-xs">We search within a 15km radius of your current location to find the best expert.</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      if (navigator.geolocation) {
                        setIsGenerating(true);
                        navigator.geolocation.getCurrentPosition(
                           async (pos) => {
                             const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                             const name = await getReverseGeocoding(loc.lat, loc.lng);
                             handleNext({ location: loc, locationName: name });
                             setIsGenerating(false);
                           },
                           () => {
                             setIsGenerating(false);
                             handleNext({});
                           }
                        );
                      } else {
                        handleNext({});
                      }
                    }}
                    disabled={isGenerating}
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    {isGenerating ? 'Fetching Location...' : 'Enable Location'}
                    {!isGenerating && <ShieldCheck size={20} />}
                  </button>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="chat"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col overflow-hidden"
            >
              <div 
                ref={chatScrollRef}
                className="flex-1 overflow-y-auto p-6 space-y-4"
              >
                {chatMessages.map((msg, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'}`}
                  >
                    <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm font-medium shadow-sm ${
                      msg.sender === 'bot' 
                        ? 'bg-white border text-natural-900 rounded-tl-none' 
                        : 'bg-primary text-white rounded-tr-none'
                    }`}>
                      {msg.text}
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Chat Quick Actions */}
              {currentStep === 'role' && (
                <div className="px-6 pb-2 flex gap-2">
                  <button onClick={() => { setChatMessages(prev => [...prev, { text: "I'm a User", sender: 'user' }]); handleNext({ role: 'user' }); }} className="bg-white border-2 border-natural-300 px-4 py-2 rounded-xl text-xs font-bold text-primary hover:border-primary transition-all">I'm a User</button>
                  <button onClick={() => { setChatMessages(prev => [...prev, { text: "I'm a Worker", sender: 'user' }]); handleNext({ role: 'worker' }); }} className="bg-white border-2 border-natural-300 px-4 py-2 rounded-xl text-xs font-bold text-accent hover:border-accent transition-all">I'm a Worker</button>
                </div>
              )}

              {currentStep === 'location' && (
                <div className="px-6 pb-2">
                  <button 
                    onClick={() => {
                      if (navigator.geolocation) {
                        setIsGenerating(true);
                        navigator.geolocation.getCurrentPosition(
                           async (pos) => {
                             const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                             const name = await getReverseGeocoding(loc.lat, loc.lng);
                             handleNext({ location: loc, locationName: name });
                             setIsGenerating(false);
                           },
                           () => {
                             setIsGenerating(false);
                             handleNext({});
                           }
                        );
                      } else {
                        handleNext({});
                      }
                    }}
                    disabled={isGenerating}
                    className="w-full bg-primary text-white py-3 rounded-xl font-bold text-sm shadow-lg flex items-center justify-center gap-2"
                  >
                    <MapPin size={16} /> 
                    {isGenerating ? 'Getting Location...' : 'Enable Location Access'}
                  </button>
                </div>
              )}

              {/* Chat Input */}
              <div className="p-4 bg-white border-t border-natural-300">
                <div className="flex items-center gap-2 bg-natural-100 p-2 rounded-2xl border-2 border-transparent focus-within:border-primary transition-all">
                  <button
                    onClick={toggleListening}
                    className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'text-natural-400 hover:text-primary hover:bg-natural-200'}`}
                    title="Voice message"
                  >
                    {isListening ? <Mic size={18} /> : <MicOff size={18} />}
                  </button>
                  <input 
                    type="text" 
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleChatSubmit()}
                    placeholder={isListening ? "Listening..." : "Type your message..."}
                    className="flex-1 bg-transparent outline-none px-3 text-sm font-bold text-natural-800"
                  />
                  <button 
                    onClick={handleChatSubmit}
                    disabled={!chatInput.trim()}
                    className="bg-primary w-10 h-10 rounded-xl flex items-center justify-center text-white disabled:opacity-50 transition-all active:scale-90"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Info */}
      <div className="p-4 bg-white border-t border-natural-300 flex items-center justify-center gap-2">
        <Sparkles size={14} className="text-primary" />
        <span className="text-[10px] font-black text-muted uppercase tracking-widest">
          Secured by Korlyn Encryption
        </span>
      </div>
    </div>
  );
}
