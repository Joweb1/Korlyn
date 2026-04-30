/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { 
  Send, MapPin, Phone, Star, RefreshCw, 
  ChevronRight, Wrench, Search, ShieldCheck, Mail, Lock,
  History, X, Plus, Trash2, LogOut, Sparkles, Settings, User as UserIcon,
  MessageSquare, Mic, MicOff
} from 'lucide-react';
import { Message, Worker, UserProfile, UserRole, OnboardingData } from './types';
import { searchWorkers, getReverseGeocoding, getUniqueSkills } from './services/workerService';
import { ProfileModal } from './components/ProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { ProfilePopover } from './components/ProfilePopover';
import { ChatListPage } from './components/ChatListPage';
import { AllWorkersPage } from './components/AllWorkersPage';
import { FullProfilePage } from './components/FullProfilePage';
import MapComponent from './components/MapComponent';
import { 
  subscribeToAuth, 
  loginWithGoogle, 
  loginWithPhone,
  registerWithPhone,
  getUserProfile, 
  createUserProfile 
} from './services/authService';
import { User as FirebaseUser } from 'firebase/auth';
import { auth, db } from './lib/firebase';
import { getDoc, doc } from 'firebase/firestore';
import { analyzeIntent, generateAIResponse, generateQuickFix, generateChatTitle } from './services/geminiService';
import { formatRelativeTime } from './lib/utils';
import { 
  createChat, 
  updateChatMessages, 
  updateChatTitle,
  deleteChat, 
  ChatSession,
  subscribeToUserChats
} from './services/chatService';

import OnboardingManager from './components/OnboardingManager';
import WorkerProfile from './components/WorkerProfile';
import DirectChat from './components/DirectChat';
import CallModal from './components/CallModal';
import RatingModal from './components/RatingModal';
import { hasPreviousInteraction } from './services/chatService';

export default function App() {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  
  // Auth Form State
  const [authView, setAuthView] = useState<'welcome' | 'login' | 'register'>('welcome');
  const [authPhone, setAuthPhone] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authConfirmPass, setAuthConfirmPass] = useState('');
  const [authError, setAuthError] = useState('');

  const handleDeleteChat = async (chatId: string) => {
    if (window.confirm('Are you sure you want to delete this conversation? This action cannot be undone.')) {
      try {
        await deleteChat(chatId);
        // If the deleted chat was with the active worker, clear active chat
        // We need to find the chat to see its workerId
        const deletedChat = directConversations.find(c => c.id === chatId);
        if (deletedChat && activeChatWorker && deletedChat.workerId === activeChatWorker.id) {
          setActiveChatWorker(null);
        }
      } catch (error) {
        console.error("Error deleting chat:", error);
      }
    }
  };

  const isPasswordStrong = (pass: string) => {
    return pass.length >= 8 && /[A-Z]/.test(pass) && /[0-9]/.test(pass);
  };

  const clearAuthFields = () => {
    setAuthPhone('');
    setAuthPass('');
    setAuthConfirmPass('');
    setAuthError('');
  };

  // Chat State
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: "Hi 👋 I'm Korlyn. What do you need help with today?",
      sender: 'system',
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number, lng: number } | undefined>();
  const [areaName, setAreaName] = useState<string>('');
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [activeChatWorker, setActiveChatWorker] = useState<Worker | null>(null);
  const [isListening, setIsListening] = useState(false);

  // Voice Recognition Setup
  const toggleListening = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Your browser does not support Speech Recognition.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputValue(transcript);
      setIsListening(false);
      // Auto-send voice transcript
      handleSend(transcript);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [callContextWorker, setCallContextWorker] = useState<Worker | null>(null);
  const [ratingContextWorker, setRatingContextWorker] = useState<Worker | null>(null);
  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isProfilePopoverOpen, setIsProfilePopoverOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [currentView, setCurrentView] = useState<'chat' | 'chatList' | 'allWorkers' | 'fullProfile'>('chat');
  const [interactionError, setInteractionError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const profilePopoverTriggerRef = useRef<HTMLDivElement>(null);

  // Chat Sessions State
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [directConversations, setDirectConversations] = useState<any[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [isLoadingChats, setIsLoadingChats] = useState(true);

  // Auth & Profile Listener
  useEffect(() => {
    let unsubscribeAuth: (() => void) | undefined;
    
    unsubscribeAuth = subscribeToAuth(async (user) => {
      setCurrentUser(user);
      if (user) {
        setIsLoadingProfile(true);
        setAuthError('');
        clearAuthFields();
        try {
          const p = await getUserProfile(user.uid);
          if (p) {
            setProfile(p);
            setShowOnboarding(false);
          } else {
            setShowOnboarding(true);
          }
        } catch (err) {
          console.error("Profile fetch error", err);
        } finally {
          setIsLoadingProfile(false);
        }
      } else {
        setProfile(null);
        setChatSessions([]);
        setDirectConversations([]);
        setCurrentChatId(null);
        setShowOnboarding(false);
        setMessages([
          {
            id: '1',
            text: "Hi 👋 I'm Korlyn. Sign in to find help or list your own skills!",
            sender: 'system',
            timestamp: new Date(),
          },
        ]);
        clearAuthFields();
      }
      setIsLoading(false);
    });

    return () => {
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  const currentChatIdRef = useRef<string | null>(null);

  useEffect(() => {
    currentChatIdRef.current = currentChatId;
  }, [currentChatId]);

  // Profile cache to avoid redundant re-fetching
  const profileCacheRef = useRef<Record<string, any>>({});

  // Stable Chat Session Subscription
  useEffect(() => {
    if (!currentUser || !profile) return;

    let isMounted = true;

    const unsubscribeChats = subscribeToUserChats(currentUser.uid, async (chats) => {
      // Create a unified list with resolved worker/contact info
      const processedChats = await Promise.all(chats.map(async (chat) => {
        // If it's an AI chat (no workerId), just return as is
        if (!chat.workerId) return chat;

        // Resolve other party info
        const otherPartyId = chat.userId === currentUser.uid ? chat.workerId : chat.userId;
        
        // Fetch profile if not already cached
        if (!profileCacheRef.current[otherPartyId]) {
          try {
            // Check workers first
            const workerDoc = await getDoc(doc(db, 'workers', otherPartyId));
            if (workerDoc.exists()) {
              profileCacheRef.current[otherPartyId] = { id: workerDoc.id, ...workerDoc.data() };
            } else {
              // Check users
              const userDoc = await getDoc(doc(db, 'users', otherPartyId));
              if (userDoc.exists()) {
                profileCacheRef.current[otherPartyId] = { id: userDoc.id, ...userDoc.data(), name: userDoc.data().name || 'User' };
              }
            }
          } catch (e) {
            console.error("Error fetching other party profile", e);
          }
        }

        return {
          ...chat,
          worker: profileCacheRef.current[otherPartyId]
        };
      }));

      if (!isMounted) return;

      // 1. AI Assistant Chats
      const korlynChats = processedChats.filter(c => !c.workerId);
      setChatSessions(korlynChats);
      
      // 2. Direct Worker-to-User Chats
      const workerChats = processedChats.filter(c => c.workerId);
      
      // Deduplicate direct chats by the "other party" ID to ensure only one entry per contact
      const deduplicatedDirect = Array.from(workerChats.reduce((acc, chat) => {
        const otherPartyId = chat.userId === currentUser.uid ? chat.workerId : chat.userId;
        const chatTime = chat.updatedAt?.toMillis ? chat.updatedAt.toMillis() : (chat.updatedAt || 0);
        
        const existing = acc.get(otherPartyId);
        const existingTime = existing ? (existing.updatedAt?.toMillis ? existing.updatedAt.toMillis() : (existing.updatedAt || 0)) : -1;
        
        if (chatTime > existingTime) {
          acc.set(otherPartyId, chat);
        }
        return acc;
      }, new Map<string, any>()).values());

      setDirectConversations(deduplicatedDirect);
      
      if (korlynChats.length > 0) {
        const theSession = korlynChats[0];
        if (!currentChatIdRef.current || currentChatIdRef.current !== theSession.id) {
          const adaptedMessages = theSession.messages.map((m: any) => ({
            ...m,
            timestamp: m.timestamp?.toDate ? m.timestamp.toDate() : new Date(m.timestamp)
          }));
          
          if (!activeChatWorker) {
            setMessages(adaptedMessages.length > 0 ? adaptedMessages : [
              {
                id: '1',
                text: "Hi 👋 I'm Korlyn. What do you need help with today?",
                sender: 'system',
                timestamp: new Date(),
              }
            ]);
            setCurrentChatId(theSession.id);
          }
        }
      } else {
        handleCreatePersistentChat();
      }
      setIsLoadingChats(false);
    });

    return () => {
      isMounted = false;
      unsubscribeChats();
    };
  }, [currentUser?.uid, !!profile]);

  const handleCreatePersistentChat = async () => {
    if (!currentUser) return;
    setIsLoadingChats(true);
    try {
      const newId = await createChat(currentUser.uid, "Korlyn AI Assistant");
      setCurrentChatId(newId);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingChats(false);
    }
  };

  const handleClearHistory = async () => {
    if (!currentChatId) return;
    const initialMsg: Message = {
      id: Date.now().toString(),
      text: "Chat cleared. How can I help you today?",
      sender: 'system',
      timestamp: new Date(),
    };
    setMessages([initialMsg]);
  };

  // Sync messages to Firestore - Robust debounced sync
  const lastSyncedMessagesRef = useRef<string>("");

  useEffect(() => {
    if (!currentChatId || !currentUser || isLoadingChats || messages.length === 0) {
      return;
    }

    const messagesHash = JSON.stringify(messages);
    const chat = chatSessions.find(c => c.id === currentChatId);
    if (chat) {
      const chatHash = JSON.stringify(chat.messages);
      if (messagesHash === chatHash || messagesHash === lastSyncedMessagesRef.current) {
        return;
      }
    }

    const syncTimeout = setTimeout(() => {
      updateChatMessages(currentChatId, messages);
      lastSyncedMessagesRef.current = messagesHash;
    }, 2000);

    return () => clearTimeout(syncTimeout);
  }, [messages, currentChatId, isLoadingChats, currentUser, chatSessions]);

  // Sync user location from profile if browser location is unavailable
  useEffect(() => {
    if (profile?.location && !userLocation) {
      setUserLocation(profile.location);
      getReverseGeocoding(profile.location.lat, profile.location.lng).then(setAreaName);
    }
  }, [profile, userLocation]);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const loc = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setUserLocation(loc);
          
          // Get area name from Google Maps
          const name = await getReverseGeocoding(loc.lat, loc.lng);
          setAreaName(name);
        },
        (error) => {
          console.error("Error getting location:", error);
          if (!profile?.location) {
            // Only set default if profile has no location either
            setUserLocation({ lat: 52.5200, lng: 13.4050 });
          }
        }
      );
    } else if (profile?.location) {
      setUserLocation(profile.location);
    }
  }, [profile]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping, profile]);

  const handleStartRegistration = async () => {
    setAuthError('');
    try {
      if (!currentUser) {
        await loginWithGoogle();
        // clearAuthFields will be called by useEffect on success
      } else {
        setShowOnboarding(true);
      }
    } catch (e: any) {
      console.error(e);
      if (e.code === 'auth/network-request-failed') {
        setAuthError('Connection error: Please check your internet or try opening in a new tab.');
      } else if (e.code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup blocked. Please allow popups or try a new tab.');
      } else {
        setAuthError('Failed to login with Google. Please try again or use a new tab.');
      }
    }
  };

  const handleOnboardingComplete = async (data: OnboardingData) => {
    if (!currentUser || !data.role) return;
    
    setIsLoading(true);
    try {
      const newProfile = await createUserProfile({
        uid: currentUser.uid,
        name: data.name,
        phone: data.phone,
        role: data.role,
        location: data.location || userLocation,
      }, data.skill, data.description, data.keywords, data.imageUrl);
      setProfile(newProfile as UserProfile);
      setShowOnboarding(false);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const [pendingFarWorkers, setPendingFarWorkers] = useState<Worker[]>([]);
  const [quickFixContext, setQuickFixContext] = useState<{ lastUserRequest: string, skill: string } | null>(null);
  const [isGlobalSearchSuggested, setIsGlobalSearchSuggested] = useState(false);

  const handleSend = async (overrideText?: any) => {
    // Safety check: Ensure we are dealing with a string
    const textToSend = typeof overrideText === 'string' ? overrideText : inputValue;
    
    if (!textToSend || typeof textToSend !== 'string' || !textToSend.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: textToSend,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = textToSend;
    setInputValue('');
    setIsTyping(true);

    // AI Title Generation on first interaction
    const isFirstUserMessage = messages.filter(m => m.sender === 'user').length === 0;
    if (isFirstUserMessage && currentChatId) {
      generateChatTitle(currentInput).then(title => {
        updateChatTitle(currentChatId, title);
        setChatSessions(prev => prev.map(s => s.id === currentChatId ? { ...s, title } : s));
      });
    }

    try {
      // --- STAGE 1: AI JSON ANALYSIS ---
      // Apply escalation logic if coming from a quick fix
      const escalationTriggers = ["not working", "still", "didn't work", "need someone", "come fix", "send someone", "don't know how"];
      const isEscalation = quickFixContext && escalationTriggers.some(t => currentInput.toLowerCase().includes(t));
      
      const analysis = await analyzeIntent(currentInput, messages);
      if (isEscalation) {
        analysis.intent = 'service_request';
        analysis.urgency = true;
      }
      
      const { intent, skills, urgency, needs_clarification, multiple_requests, confidence } = analysis;

      let responseText = "";
      let foundWorkers: Worker[] = [];
      let suggestion: string | undefined;
      let systemAction: 'general_reply' | 'clarify' | 'quick_fix' | 'show_workers_urgent' | 'show_workers_normal' | 'no_results' | 'onboarding' | 'multi_intent' = 'general_reply';

      const lowerInput = currentInput.toLowerCase();
      const isAffirmative = lowerInput.includes('yes') || lowerInput.includes('ok') || lowerInput.includes('sure') || lowerInput.includes('show');
      const isNegative = lowerInput.includes('no') || lowerInput.includes('nah') || lowerInput.includes('don\'t') || lowerInput.includes('not now');
      const isGlobalRequest = lowerInput.includes('global') || lowerInput.includes('worldwide');
      const isWiderRequest = lowerInput.includes('wider') || lowerInput.includes('radius');

      // --- STAGE 2: STRATEGY SELECTION ENGINE ---
      let strategy: any = 'GENERAL_GUIDANCE';
      
      // PRIORITY -1: Global/Wider Search Handler
      if (isGlobalSearchSuggested && (isGlobalRequest || isWiderRequest || isAffirmative)) {
        setPendingFarWorkers([]);
        setIsGlobalSearchSuggested(false);
        const searchCriteria = skills.length > 0 ? skills[0] : (quickFixContext?.skill || currentInput);
        const effectiveLocation = userLocation || profile?.location;

        if (isGlobalRequest) {
          // GLOBAL SEARCH: No location restriction
          const allWorkers = await searchWorkers(searchCriteria);
          
          if (allWorkers.length > 0) {
            foundWorkers = allWorkers;
            strategy = 'NORMAL_MATCHING';
            responseText = `Got it 👍 I've searched worldwide and found ${allWorkers.length} professionals for you.`;
          } else {
            strategy = 'RECOVERY';
            responseText = "If you know someone skilled in your area, you can invite them to join Korlyn so more people can find them. 👍";
          }
        } else if (isWiderRequest || isAffirmative) {
          // WIDER SEARCH: Show distal workers (already searched) or increase radius
          const allWorkers = await searchWorkers(searchCriteria, effectiveLocation || undefined);
          const WIDER_THRESHOLD = 50;
          const widerWorkers = allWorkers.filter(w => (w.distanceValue || 0) <= WIDER_THRESHOLD);
          
          if (widerWorkers.length > 0) {
            foundWorkers = widerWorkers;
            strategy = 'NORMAL_MATCHING';
            responseText = `Alright 👍 I've expanded the search radius and found ${widerWorkers.length} professionals nearby.`;
          } else {
            strategy = 'RECOVERY';
            responseText = "I still couldn't find anyone within 50km. Should I try a **global search** across the entire platform?";
            setIsGlobalSearchSuggested(true);
          }
        }
      }
      // PRIORITY 0: Distal worker follow-up (Manual override)
      else if (pendingFarWorkers.length > 0 && (isAffirmative || isNegative)) {
        if (isAffirmative) {
          foundWorkers = [...pendingFarWorkers];
          setPendingFarWorkers([]);
          strategy = 'NORMAL_MATCHING';
        } else {
          setPendingFarWorkers([]);
          strategy = 'GENERAL_GUIDANCE'; 
        }
      }
      // PRIORITY 1: No skills detected (Greeting/Casual/Frustration)
      else if (skills.length === 0 && intent !== 'onboarding_worker') {
        strategy = 'GENERAL_GUIDANCE';
        if (needs_clarification || intent === 'unclear') strategy = 'CLARIFICATION';
      }
      // PRIORITY 2: Multi-intent
      else if (multiple_requests || intent === 'multi_intent') {
        strategy = 'MULTI_INTENT';
      }
      // PRIORITY 3: Needs Clarification / Low Confidence
      else if (needs_clarification || confidence < 0.5) {
        strategy = 'CLARIFICATION';
      }
      // PRIORITY 4 & 5: Service Request (Search DB Strategy)
      else if (intent === 'service_request' || (intent === 'problem_description' && urgency)) {
        setPendingFarWorkers([]);
        const effectiveLocation = userLocation || profile?.location;
        
        if (!effectiveLocation) {
          strategy = 'CLARIFICATION';
          responseText = "I need your location to find nearby workers. Could you type your area (e.g. Wuse, Garki)? 👍";
        } else {
          const searchCriteria = skills.length > 0 ? skills[0] : currentInput;
          const allWorkers = await searchWorkers(searchCriteria, effectiveLocation || undefined);
          
          const PROXIMITY_THRESHOLD = 5; 
          const nearWorkers = allWorkers.filter(w => (w.distanceValue || 0) <= PROXIMITY_THRESHOLD);
          const farWorkers = allWorkers.filter(w => (w.distanceValue || 0) > PROXIMITY_THRESHOLD);

          if (nearWorkers.length > 0) {
            foundWorkers = nearWorkers;
            strategy = urgency ? 'URGENT_MATCHING' : 'NORMAL_MATCHING';
          } else if (farWorkers.length > 0) {
            setPendingFarWorkers(farWorkers);
            strategy = 'RECOVERY'; 
            responseText = `I couldn't find any pros within 5km, but I found ${farWorkers.length} a bit further away. Should I try a **wider search** or a **global search**?`;
            setIsGlobalSearchSuggested(true);
          } else {
            strategy = 'RECOVERY';
            responseText = "I couldn't find anyone nearby. Should I try a **wider search** (50km) or a **global search**?";
            setIsGlobalSearchSuggested(true);
          }
        }
      }
      // PRIORITY 6: Problem Description (Quick Fix Strategy)
      else if (intent === 'problem_description') {
        strategy = 'QUICK_FIX_ASSIST';
        const fix = await generateQuickFix(analysis);
        suggestion = `🛠️ **Quick Tip:** ${fix}`;
        setQuickFixContext({ lastUserRequest: currentInput, skill: skills[0] || 'pro' });
      }
      // SPECIAL: Onboarding
      else if (intent === 'onboarding_worker') {
        strategy = 'ONBOARDING';
      }

      // --- STAGE 3: EXECUTE STRATEGY (AI RESPONSE GENERATION) ---
      if (!responseText) {
        responseText = await generateAIResponse(strategy, analysis, messages);
      }

      const systemResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: responseText,
        sender: 'system',
        timestamp: new Date(),
        workers: foundWorkers.length > 0 ? foundWorkers : undefined,
        suggestion: suggestion
      };
      setMessages(prev => [...prev, systemResponse]);

      // Reset global search suggestion if we found workers or changed topic significantly
      if (foundWorkers.length > 0 || intent === 'onboarding_worker') {
        setIsGlobalSearchSuggested(false);
      }

      // Reset quick fix context if intent moved to service_request
      if (intent === 'service_request') setQuickFixContext(null);

    } catch (error) {
      console.error("Conversation error:", error);
      const errorResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: "I'm having a little trouble connecting right now. Could you try your request again?",
        sender: 'system',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorResponse]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleRate = async (worker: Worker) => {
    if (!currentUser) return;
    
    const hasWorked = await hasPreviousInteraction(currentUser.uid, worker.id);
    if (hasWorked) {
      setRatingContextWorker(worker);
      setIsRatingModalOpen(true);
      setInteractionError('');
    } else {
      setInteractionError(`You can only rate workers you have messaged or worked with. Try sending a message to ${worker.name} first!`);
      setTimeout(() => setInteractionError(''), 5000);
    }
  };

  if (isLoading || isLoadingProfile) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-natural-50 text-primary">
        <RefreshCw className="animate-spin mb-4" size={32} />
        <p className="text-xs font-black uppercase tracking-widest animate-pulse">Initializing Korlyn...</p>
      </div>
    );
  }

  // --- WELCOME & AUTH SCREEN ---
  if (!profile && !showOnboarding) {
    return (
      <div className="h-screen bg-natural-50 flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-sm w-full space-y-8">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-20 h-20 bg-primary rounded-2xl flex items-center justify-center text-white text-4xl font-display font-bold mx-auto shadow-2xl shadow-primary/30"
          >
            K
          </motion.div>
          
          <AnimatePresence mode="wait">
            {authView === 'welcome' && (
              <motion.div 
                key="welcome"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <div>
                  <h1 className="text-4xl font-display font-bold text-natural-900 tracking-tight">Korlyn</h1>
                  <p className="text-muted mt-2 text-sm font-medium">Connect with nearby skilled workers instantly.</p>
                </div>
                
                <div className="space-y-3">
                  <button 
                    onClick={() => setAuthView('login')}
                    className="w-full bg-white border-2 border-natural-300 text-natural-900 py-4 rounded-2xl font-black text-lg hover:border-primary transition-all flex items-center justify-center gap-2"
                  >
                    Sign in with Phone
                  </button>

                  <button 
                    onClick={handleStartRegistration}
                    className="w-full bg-primary text-white py-4 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 hover:bg-opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                  >
                    Continue with Google
                  </button>
                </div>

                <div className="pt-8">
                  <p className="text-base font-medium text-muted">
                    New here? <button onClick={() => setAuthView('register')} className="text-primary font-black hover:underline cursor-pointer">Create account</button>
                  </p>
                </div>
              </motion.div>
            )}

            {(authView === 'login' || authView === 'register') && (
              <motion.div 
                key="form"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-6 text-left bg-white p-8 rounded-3xl border-2 border-natural-200 shadow-xl"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-black text-natural-900">
                    {authView === 'login' ? 'Welcome Back' : 'Join Korlyn'}
                  </h2>
                  <button onClick={() => { setAuthView('welcome'); setAuthError(''); }} className="text-muted hover:text-primary font-bold text-xs uppercase tracking-widest">Cancel</button>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-muted">Phone Number</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                      <input 
                        type="tel" 
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        placeholder="+1 555 000 0000"
                        className="w-full pl-12 pr-4 py-3 bg-natural-100 rounded-xl border-2 border-transparent focus:border-primary transition-all outline-none font-medium text-natural-900"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-muted">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                      <input 
                        type="password" 
                        value={authPass}
                        onChange={(e) => setAuthPass(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-12 pr-4 py-3 bg-natural-100 rounded-xl border-2 border-transparent focus:border-primary transition-all outline-none font-medium text-natural-900"
                      />
                    </div>
                    {authView === 'register' && authPass && (
                      <div className="flex gap-1 mt-1">
                        <div className={`h-1 flex-1 rounded-full ${authPass.length >= 8 ? 'bg-green-500' : 'bg-natural-300'}`} />
                        <div className={`h-1 flex-1 rounded-full ${/[A-Z]/.test(authPass) ? 'bg-green-500' : 'bg-natural-300'}`} />
                        <div className={`h-1 flex-1 rounded-full ${/[0-9]/.test(authPass) ? 'bg-green-500' : 'bg-natural-300'}`} />
                      </div>
                    )}
                    {authView === 'register' && authPass && !isPasswordStrong(authPass) && (
                      <p className="text-[10px] text-muted-foreground font-medium">Use 8+ chars, 1 uppercase, 1 number</p>
                    )}
                  </div>

                  {authView === 'register' && (
                    <div className="space-y-2">
                      <label className="text-xs font-black uppercase tracking-widest text-muted">Confirm Password</label>
                      <div className="relative">
                        <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                        <input 
                          type="password" 
                          value={authConfirmPass}
                          onChange={(e) => setAuthConfirmPass(e.target.value)}
                          placeholder="••••••••"
                          className="w-full pl-12 pr-4 py-3 bg-natural-100 rounded-xl border-2 border-transparent focus:border-primary transition-all outline-none font-medium text-natural-900"
                        />
                      </div>
                      {authConfirmPass && authPass !== authConfirmPass && (
                        <p className="text-[10px] text-red-500 font-bold">Passwords don't match</p>
                      )}
                    </div>
                  )}
                </div>

                {authError && <p className="text-red-500 text-xs font-bold bg-red-50 p-3 rounded-lg border border-red-100">{authError}</p>}

                <button 
                  onClick={async () => {
                    setAuthError('');
                    if (authView === 'register') {
                      if (!isPasswordStrong(authPass)) {
                        setAuthError('Password is too weak');
                        return;
                      }
                      if (authPass !== authConfirmPass) {
                        setAuthError('Passwords do not match');
                        return;
                      }
                    }
                    
                    try {
                      if (authView === 'login') {
                        await loginWithPhone(authPhone, authPass);
                      } else {
                        await registerWithPhone(authPhone, authPass);
                        setShowOnboarding(true);
                      }
                    } catch (e: any) {
                      console.error(e);
                      if (e.code === 'auth/network-request-failed') {
                        setAuthError('Connection error: Please check your internet connection.');
                      } else {
                        setAuthError(e.message || 'Authentication failed');
                      }
                    }
                  }}
                  className="w-full bg-primary text-white py-4 rounded-xl font-black text-lg shadow-lg hover:shadow-primary/20 transition-all active:scale-[0.98]"
                >
                  {authView === 'login' ? 'Login' : 'Create Account'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  // --- NEW UNIFIED ONBOARDING ---
  if (!profile && showOnboarding) {
    return (
      <OnboardingManager 
        onComplete={handleOnboardingComplete} 
        initialLocation={userLocation} 
      />
    );
  }

  // --- MAIN CHAT VIEW ---
  return (
    <>
    <div className="flex flex-col h-screen bg-natural-50 max-w-2xl mx-auto border-x border-natural-300 shadow-xl relative overflow-hidden">
      {/* Header */}
      <header className="h-20 border-b border-natural-300 flex items-center justify-between px-6 bg-white sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-primary/20">
            <Sparkles size={20} />
          </div>
          <div>
            <h1 className="text-xl font-display font-bold tracking-tight text-natural-900 leading-tight">Korlyn</h1>
            <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-muted">
              <MapPin size={10} />
              <span>{areaName || 'Locating...'}</span>
              <span className="w-1 h-1 rounded-full bg-primary mx-0.5"></span>
              <span className="text-primary truncate max-w-[100px]">
                {profile?.role === 'worker' 
                   ? (profile.skills?.[0] || (profile as any).skill || profile.keywords?.[0] || 'Pro Specialist') 
                   : (profile?.name.split(' ')[0] || 'Client')}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {currentUser && (
            <div className="flex items-center gap-1 relative" ref={profilePopoverTriggerRef}>
              <button 
                onClick={() => setIsProfilePopoverOpen(!isProfilePopoverOpen)}
                className="p-1.5 bg-natural-100 hover:bg-primary/10 rounded-xl transition-all border border-natural-200 group h-11 px-3 flex items-center gap-2"
                title="Your Account"
              >
                <div className="w-7 h-7 bg-primary rounded-lg flex items-center justify-center text-white font-black text-xs">
                  {profile?.name[0].toUpperCase()}
                </div>
                <UserIcon size={18} className="text-natural-600 group-hover:text-primary transition-colors" />
              </button>

              <ProfilePopover 
                isOpen={isProfilePopoverOpen}
                onClose={() => setIsProfilePopoverOpen(false)}
                triggerRef={profilePopoverTriggerRef}
                profile={profile!}
                unreadCount={0}
                onViewProfile={() => setCurrentView('fullProfile')}
                onViewChats={() => setCurrentView('chatList')}
                onViewAllWorkers={() => setCurrentView('allWorkers')}
                onViewSettings={() => setIsSettingsModalOpen(true)}
                onLogout={() => auth.signOut()}
              />
            </div>
          )}
        </div>
      </header>

      {/* Single session - History Overlay removed per request */}

      {/* Message List */}
      <main 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide"
      >
        <AnimatePresence initial={false}>
          {isLoadingChats ? (
            <div className="h-full flex flex-col items-center justify-center gap-4">
              <div className="w-10 h-10 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
              <p className="text-[10px] font-black text-muted uppercase tracking-widest animate-pulse">Loading Conversations...</p>
            </div>
          ) : messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                msg.sender === 'user' ? 'bg-primary text-white' : 'bg-natural-200'
              }`}>
                {msg.sender === 'user' ? <UserIcon size={16} /> : <span className="text-xs font-bold text-natural-800">K</span>}
              </div>

              <div className={`flex flex-col gap-3 max-w-[85%] ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`p-4 rounded-xl text-sm leading-relaxed border ${
                  msg.sender === 'user' 
                    ? 'bg-primary text-white border-primary rounded-tr-none shadow-lg shadow-primary/10' 
                    : 'bg-white text-natural-800 border-natural-300 rounded-tl-none shadow-sm'
                }`}>
                  <div className="prose prose-sm max-w-none">
                    <Markdown>{msg.text}</Markdown>
                  </div>
                </div>
                
                <span className="text-[9px] font-black text-muted uppercase px-1">
                  {formatRelativeTime(msg.timestamp)}
                </span>

                {/* Suggestion / DIY Tip */}
                {msg.suggestion && (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-start gap-2 bg-accent/5 p-4 rounded-2xl border border-accent/10 w-full max-w-sm"
                  >
                    <div className="w-8 h-8 rounded-xl bg-accent/10 flex items-center justify-center shrink-0">
                      <Sparkles size={16} className="text-accent" />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-bold text-accent/80 uppercase tracking-widest mb-1">Recommendation</p>
                      <div className="text-[13px] leading-relaxed text-natural-800 font-medium italic prose prose-sm max-w-none">
                        <Markdown>{msg.suggestion}</Markdown>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Worker List View - Map and Cards */}
                {msg.workers && (
                  <div className="w-full space-y-4">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="w-full h-[200px] sm:h-[300px] overflow-hidden rounded-3xl border border-natural-300 shadow-lg relative"
                    >
                      <MapComponent 
                        workers={msg.workers}
                        userLocation={userLocation}
                        selectedWorker={selectedWorker}
                        onSelectWorker={setSelectedWorker}
                      />
                    </motion.div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                    {msg.workers.map((worker) => (
                        <div 
                          key={worker.id}
                          onClick={() => setSelectedWorker(worker)}
                          className="bg-white border border-natural-300 p-4 rounded-3xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
                        >
                          <div className="flex items-start justify-between mb-3">
                            <img 
                              src={worker.image} 
                              alt={worker.name} 
                              className="w-14 h-14 bg-natural-100 rounded-2xl object-cover shadow-sm group-hover:scale-105 transition-transform"
                            />
                            <span className="text-[10px] font-bold bg-accent text-white px-2.5 py-1 rounded-full uppercase tracking-wider">
                              {worker.distance}
                            </span>
                          </div>
                          <h3 className="font-black text-base text-natural-900 group-hover:text-primary transition-colors">{worker.name}</h3>
                          <div className="flex items-center gap-1 mb-4">
                            <p className="text-xs text-muted font-bold uppercase tracking-tight">{worker.skill}</p>
                            <span className="text-muted text-[10px]">•</span>
                            <div className="flex items-center gap-0.5 text-xs text-accent font-black">
                              <Star size={12} fill="currentColor" />
                              {worker.rating}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveChatWorker(worker);
                              }}
                              className="flex-1 flex items-center justify-center gap-2 bg-primary text-white py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-md hover:bg-opacity-95 active:scale-[0.98] transition-all"
                            >
                              <MessageSquare size={12} />
                              Message
                            </button>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedWorker(worker);
                                // Scroll to map logic could be added here if map is far
                              }}
                              className={`w-12 h-12 flex items-center justify-center rounded-2xl transition-all ${selectedWorker?.id === worker.id ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-natural-100 text-natural-600 hover:bg-natural-200'}`}
                              title="View on Map"
                            >
                              <MapPin size={16} />
                            </button>
                            <button 
                              className="px-4 bg-natural-100 text-natural-600 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-natural-200 transition-all underline decoration-primary/30 underline-offset-4"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ))
        }
      </AnimatePresence>
        
        {isTyping && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-3"
          >
            <div className="w-8 h-8 rounded-full bg-natural-200 flex items-center justify-center shrink-0">
              <span className="text-xs font-bold text-natural-800 animate-pulse">K</span>
            </div>
            <div className="bg-white px-4 py-2 rounded-2xl rounded-tl-none border border-natural-300 shadow-sm flex items-center gap-1">
              <div className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce"></div>
              <div className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-1.5 h-1.5 bg-primary/40 rounded-full animate-bounce [animation-delay:0.4s]"></div>
            </div>
          </motion.div>
        )}
      </main>

      {/* Input Area */}
      <div className="p-6 bg-natural-50 border-t border-natural-300">
        <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-natural-300 focus-within:border-primary shadow-sm transition-all">
          <button 
            onClick={toggleListening}
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'text-natural-400 hover:text-primary hover:bg-natural-100'}`}
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
          <input 
            type="text" 
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={isListening ? 'Listening...' : (profile?.role === 'worker' ? 'Search jobs nearby...' : 'I need a plumber...')} 
            className="flex-1 bg-transparent border-none outline-none px-3 text-sm text-natural-800 placeholder-muted font-medium" 
          />
          <button 
            onClick={handleSend}
            disabled={!inputValue.trim()}
            className="bg-primary w-10 h-10 flex items-center justify-center rounded-xl text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-opacity-90 shadow-md transition-all"
          >
            <Send size={18} />
          </button>
        </div>
        <p 
          onClick={() => profile?.role !== 'worker' && setCurrentView('allWorkers')}
          className={`text-[10px] text-center text-muted mt-3 uppercase tracking-widest font-bold opacity-80 ${profile?.role !== 'worker' ? 'hover:text-primary cursor-pointer transition-colors' : ''}`}
        >
          Korlyn {profile?.role.toUpperCase()} Beta • Nearby Experts
        </p>
      </div>
    </div>

      <AnimatePresence>
        {selectedWorker && (
          <WorkerProfile 
            worker={selectedWorker} 
            onBack={() => setSelectedWorker(null)}
            onMessage={(worker) => {
              setActiveChatWorker(worker);
            }}
            onCall={(worker) => {
              setCallContextWorker(worker);
              setIsCallModalOpen(true);
            }}
            onRate={handleRate}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeChatWorker && currentUser && (
          <DirectChat 
            worker={activeChatWorker}
            userId={currentUser.uid}
            onBack={() => setActiveChatWorker(null)}
            onCall={(worker) => {
              setCallContextWorker(worker);
              setIsCallModalOpen(true);
            }}
            onDelete={handleDeleteChat}
          />
        )}
      </AnimatePresence>

      {callContextWorker && (
        <CallModal 
          worker={callContextWorker}
          isOpen={isCallModalOpen}
          onClose={() => setIsCallModalOpen(false)}
          onMessageInstead={() => {
            setActiveChatWorker(callContextWorker);
            setSelectedWorker(null);
          }}
        />
      )}

      {ratingContextWorker && currentUser && (
        <AnimatePresence>
          {isRatingModalOpen && (
            <RatingModal 
              worker={ratingContextWorker}
              userId={currentUser.uid}
              userName={profile?.name || 'User'}
              onClose={() => setIsRatingModalOpen(false)}
            />
          )}
        </AnimatePresence>
      )}

      <AnimatePresence>
        {interactionError && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[90%] max-w-md z-[70] bg-red-600 text-white p-4 rounded-2xl shadow-2xl font-black text-xs uppercase tracking-widest text-center"
          >
            {interactionError}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Profile Modal */}
      {profile && currentUser && (
        <ProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          profile={profile}
          userId={currentUser.uid}
        />
      )}

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        onClearHistory={handleClearHistory}
        onLogout={() => auth.signOut()}
      />

      {/* New Navigation Views */}
      {profile && currentUser && (
        <>
          <FullProfilePage 
            isOpen={currentView === 'fullProfile'}
            onClose={() => setCurrentView('chat')}
            profile={profile}
            onEdit={() => setIsProfileModalOpen(true)}
          />
          
          <ChatListPage 
            isOpen={currentView === 'chatList'}
            onClose={() => setCurrentView('chat')}
            chats={directConversations}
            onSelectChat={(chat) => {
              if (chat.worker) {
                setActiveChatWorker(chat.worker);
              }
              setCurrentView('chat');
            }}
            onDeleteChat={(id) => handleDeleteChat(id)}
            isLoading={isLoadingChats}
          />

          <AllWorkersPage 
            isOpen={currentView === 'allWorkers'}
            onClose={() => setCurrentView('chat')}
            userLocation={userLocation}
            userAreaName={areaName}
            onSelectWorker={(worker) => setSelectedWorker(worker)}
            onChatWorker={(worker) => {
              setActiveChatWorker(worker);
              setCurrentView('chat');
            }}
            onCallWorker={(worker) => {
              setCallContextWorker(worker);
              setIsCallModalOpen(true);
            }}
          />
        </>
      )}
    </>
  );
}
