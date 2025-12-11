import React, { useState, useRef, useEffect } from 'react';
import { SubjectMode, Message, Role, SUBJECTS, LearningProfile, UserProfile, AVATARS, Avatar } from './types';
import { generateGeminiResponse, generateSpeech } from './services/geminiService';
import { Send, Image as ImageIcon, Mic, Volume2, X, RefreshCw, ChevronLeft, Download, Flame, Sparkles, Settings, Eye, Ear, Brain, Plus, User as UserIcon, LogOut } from 'lucide-react';

const STORAGE_KEY = 'gemJuniors_profiles';

const App: React.FC = () => {
  // --- Global State ---
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  
  // --- Chat/Mode State ---
  const [currentMode, setCurrentMode] = useState<SubjectMode | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // --- Refs ---
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // --- Profile Management ---

  // Load profiles on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setProfiles(JSON.parse(stored));
      } catch (e) {
        console.error("Failed to parse profiles", e);
      }
    }
  }, []);

  const saveProfiles = (newProfiles: UserProfile[]) => {
    setProfiles(newProfiles);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newProfiles));
  };

  const handleCreateUser = (name: string, avatarId: string) => {
    const newUser: UserProfile = {
      id: Date.now().toString(),
      name,
      avatarId,
      streak: 1, // Start with 1 day streak!
      lastVisit: new Date().toDateString(),
      preferences: {
        visualAid: false,
        dyslexiaFont: false,
        auditory: false,
        clearText: false
      }
    };
    saveProfiles([...profiles, newUser]);
    setCurrentProfile(newUser);
    setIsCreatingProfile(false);
  };

  const handleSelectUser = (profile: UserProfile) => {
    const today = new Date().toDateString();
    let newStreak = profile.streak;

    if (profile.lastVisit !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      if (profile.lastVisit === yesterday.toDateString()) {
        newStreak += 1;
      } else {
        // Streak broken if last visit was before yesterday, but we give them 1 for today
        // Or keep the old logic: if older, reset to 1.
        // Let's reset to 1 if missed a day, unless it's a new user (streak 0? no, initialized 1).
        // Actually, if last visit was 2 days ago, streak resets to 1 (for today).
        newStreak = 1; 
      }
    }

    const updatedProfile = { 
      ...profile, 
      streak: newStreak, 
      lastVisit: today 
    };

    // Update in profiles list
    const updatedList = profiles.map(p => p.id === profile.id ? updatedProfile : p);
    saveProfiles(updatedList);
    
    setCurrentProfile(updatedProfile);
  };

  const updatePreferences = (key: keyof LearningProfile) => {
    if (!currentProfile) return;
    const updatedProfile = {
      ...currentProfile,
      preferences: {
        ...currentProfile.preferences,
        [key]: !currentProfile.preferences[key]
      }
    };
    const updatedList = profiles.map(p => p.id === currentProfile.id ? updatedProfile : p);
    saveProfiles(updatedList);
    setCurrentProfile(updatedProfile);
  };

  // --- Chat Logic ---

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initial welcome message when mode is selected
  useEffect(() => {
    if (currentMode && currentProfile) {
      setMessages([
        {
          id: 'init',
          role: Role.MODEL,
          text: `Hi ${currentProfile.name}! I'm GemJuniors. Welcome to ${currentMode}! What shall we do today? ${currentMode === SubjectMode.CREATIVE ? 'You can ask me to draw a picture!' : ''}`,
        }
      ]);
      setSelectedImage(null);
    }
  }, [currentMode, currentProfile]); // Added currentProfile dep

  // Auto-Read Effect
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (currentProfile?.preferences.auditory && lastMessage && lastMessage.role === Role.MODEL && lastMessage.id !== 'init') {
        const timer = setTimeout(() => {
            playTTS(lastMessage.id, lastMessage.text);
        }, 500);
        return () => clearTimeout(timer);
    }
  }, [messages, currentProfile]);


  const handleSendMessage = async (text: string = inputValue) => {
    if ((!text.trim() && !selectedImage) || !currentMode || !currentProfile) return;

    const newMessage: Message = {
      id: Date.now().toString(),
      role: Role.USER,
      text: text,
      image: selectedImage || undefined,
    };

    setMessages(prev => [...prev, newMessage]);
    setInputValue('');
    setSelectedImage(null);
    setIsLoading(true);

    try {
      const { text: responseText, image } = await generateGeminiResponse(
        newMessage.text, 
        newMessage.image, 
        currentMode,
        currentProfile.preferences
      );
      
      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: Role.MODEL,
        text: responseText,
        image: image,
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (e) {
      console.error(e);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: Role.MODEL,
        text: "Oops! Something went wrong."
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Oops! Your browser doesn't support voice input. Try using Chrome!");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputValue(prev => prev ? `${prev} ${transcript}` : transcript);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsListening(false);
    };

    recognition.start();
  };


  const playTTS = async (messageId: string, text: string) => {
    if (currentSourceRef.current) {
      currentSourceRef.current.stop();
      currentSourceRef.current = null;
    }
    
    if (isSpeaking === messageId) {
      setIsSpeaking(null);
      return;
    }

    setIsSpeaking(messageId);
    
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    
    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }

    const audioBuffer = await generateSpeech(text);
    
    if (audioBuffer && audioContextRef.current) {
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => setIsSpeaking(null);
      source.start();
      currentSourceRef.current = source;
    } else {
      setIsSpeaking(null);
    }
  };

  const downloadImage = (imageUrl: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = 'gemjuniors-art.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // --- Sub-Components (Renderers) ---

  const CreateProfileScreen = () => {
    const [name, setName] = useState('');
    const [selectedAvatar, setSelectedAvatar] = useState<Avatar>(AVATARS[0]);

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-[2rem] shadow-xl p-8 max-w-2xl w-full border-4 border-indigo-100">
          <div className="flex justify-between items-center mb-6">
             <button 
                onClick={() => setIsCreatingProfile(false)}
                className="text-slate-400 hover:text-slate-600"
                hidden={profiles.length === 0}
             >
                <ChevronLeft size={32} />
             </button>
             <h2 className="text-3xl font-black text-center text-kid-purple flex-1">New Profile</h2>
             <div className="w-8"></div>
          </div>
          
          <div className="space-y-8">
            <div className="text-center">
              <label className="block text-xl font-bold text-slate-600 mb-3">What is your name?</label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Type your name..."
                className="w-full text-center text-2xl p-4 rounded-xl border-2 border-slate-200 focus:border-kid-blue focus:ring-4 focus:ring-kid-blue/20 outline-none transition-all"
                autoFocus
              />
            </div>

            <div>
              <p className="text-center text-xl font-bold text-slate-600 mb-4">Pick your avatar!</p>
              <div className="grid grid-cols-4 gap-4">
                {AVATARS.map(av => (
                  <button
                    key={av.id}
                    onClick={() => setSelectedAvatar(av)}
                    className={`
                      aspect-square rounded-2xl text-4xl flex items-center justify-center border-4 transition-all
                      ${selectedAvatar.id === av.id 
                        ? `${av.bg} scale-110 shadow-lg ring-4 ring-offset-2 ring-indigo-200` 
                        : 'bg-slate-50 border-slate-100 hover:bg-slate-100'
                      }
                    `}
                  >
                    {av.emoji}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => handleCreateUser(name, selectedAvatar.id)}
              disabled={!name.trim()}
              className={`
                w-full py-4 rounded-xl text-2xl font-bold text-white transition-all transform hover:scale-[1.02] active:scale-[0.98]
                ${!name.trim() 
                  ? 'bg-slate-300 cursor-not-allowed' 
                  : 'bg-gradient-to-r from-kid-blue to-kid-purple shadow-xl shadow-indigo-200'
                }
              `}
            >
              Let's Play! 🚀
            </button>
          </div>
        </div>
      </div>
    );
  };

  const ProfileSelectionScreen = () => {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <h1 className="text-4xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-kid-blue to-kid-purple mb-12 text-center">
          Who is playing today?
        </h1>
        
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
          {profiles.map(profile => {
             const avatar = AVATARS.find(a => a.id === profile.avatarId) || AVATARS[0];
             return (
               <button
                  key={profile.id}
                  onClick={() => handleSelectUser(profile)}
                  className="group flex flex-col items-center gap-4 transition-transform hover:scale-105"
               >
                 <div className={`w-32 h-32 md:w-40 md:h-40 rounded-full ${avatar.bg} border-4 flex items-center justify-center text-6xl shadow-md group-hover:shadow-xl transition-all`}>
                   {avatar.emoji}
                 </div>
                 <span className="text-2xl font-bold text-slate-600 group-hover:text-kid-purple">{profile.name}</span>
               </button>
             )
          })}

          <button
            onClick={() => setIsCreatingProfile(true)}
            className="group flex flex-col items-center gap-4 transition-transform hover:scale-105"
          >
            <div className="w-32 h-32 md:w-40 md:h-40 rounded-full bg-slate-200 border-4 border-slate-300 border-dashed flex items-center justify-center text-slate-400 shadow-sm group-hover:shadow-md transition-all">
              <Plus size={48} strokeWidth={3} />
            </div>
            <span className="text-2xl font-bold text-slate-400 group-hover:text-slate-600">New Player</span>
          </button>
        </div>
      </div>
    );
  };

  const renderHome = () => {
    if (!currentProfile) return null;
    const avatar = AVATARS.find(a => a.id === currentProfile.avatarId) || AVATARS[0];

    return (
      <div className="min-h-screen bg-slate-50 p-6 flex flex-col items-center justify-center max-w-5xl mx-auto relative">
        {/* Top Bar */}
        <div className="absolute top-6 left-6 flex items-center gap-3">
             <button 
               onClick={() => setCurrentProfile(null)} 
               className={`w-12 h-12 rounded-full ${avatar.bg} border-2 flex items-center justify-center text-2xl shadow-sm hover:scale-105 transition-transform`}
               title="Switch User"
             >
               {avatar.emoji}
             </button>
             <div className="hidden md:block">
               <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Player</p>
               <p className="font-bold text-slate-700">{currentProfile.name}</p>
             </div>
        </div>

        {/* Streak Badge */}
        <div className="absolute top-6 right-6 bg-white border-2 border-orange-100 rounded-2xl px-4 py-2 shadow-sm flex items-center gap-2 animate-bounce hover:animate-none transition-all">
          <Flame className="text-orange-500 fill-orange-500" size={24} />
          <div>
            <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Streak</span>
            <span className="text-xl font-black text-slate-800">{currentProfile.streak} Days</span>
          </div>
        </div>

        <div className="text-center mb-10 space-y-4 mt-12 md:mt-0">
          <h1 className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-kid-blue to-kid-purple pb-2">
            Hi, {currentProfile.name}!
          </h1>
          <p className="text-2xl text-slate-500 font-medium">What adventure shall we go on?</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
          {SUBJECTS.map((subject) => (
            <button
              key={subject.id}
              onClick={() => setCurrentMode(subject.id)}
              className={`${subject.color} group relative overflow-hidden p-8 rounded-[2.5rem] text-left transition-all duration-300 hover:scale-105 hover:shadow-xl shadow-md border-4 border-white/50`}
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-125 transition-transform text-8xl">
                {subject.icon}
              </div>
              <div className="relative z-10">
                <span className="text-5xl mb-4 block shadow-sm filter drop-shadow-md">{subject.icon}</span>
                <h3 className="text-2xl font-bold text-white mb-2 shadow-black/10 drop-shadow-md">{subject.id}</h3>
                <p className="text-white/90 font-medium text-lg leading-tight">{subject.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderChat = () => {
    if (!currentProfile) return null;
    const activeSubject = SUBJECTS.find(s => s.id === currentMode);
    const prefs = currentProfile.preferences;

    return (
      <div className={`h-screen flex flex-col bg-slate-50 overflow-hidden ${prefs.dyslexiaFont ? 'font-dyslexia' : ''}`}>
        
        {/* Dynamic Styles for Dyslexia Mode */}
        {prefs.dyslexiaFont && (
          <style>{`
            .font-dyslexia {
              font-family: 'Comic Sans MS', 'Chalkboard SE', sans-serif !important;
              letter-spacing: 0.05em;
              line-height: 1.8;
            }
          `}</style>
        )}

        {/* Header */}
        <div className={`p-4 ${activeSubject?.color} shadow-lg z-10 flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setCurrentMode(null)}
              className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-xl transition-colors backdrop-blur-sm"
            >
              <ChevronLeft size={28} strokeWidth={3} />
            </button>
            <div className="text-white">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                {activeSubject?.icon} {activeSubject?.id}
              </h2>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
             <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-xl transition-colors backdrop-blur-sm ${showSettings ? 'bg-white text-kid-purple' : 'bg-white/20 hover:bg-white/30 text-white'}`}
              title="Learning Tools"
            >
              <Settings size={24} strokeWidth={2.5} />
            </button>

            <button 
              onClick={() => {
                setMessages([]); 
                setCurrentMode(currentMode); // Reset
              }}
              className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-xl transition-colors backdrop-blur-sm"
              title="Start Over"
            >
              <RefreshCw size={24} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="bg-white border-b-2 border-indigo-100 p-4 animate-in slide-in-from-top-4 z-20 shadow-md">
             <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Learning Tools for {currentProfile.name}</h3>
             <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <button 
                  onClick={() => updatePreferences('visualAid')}
                  className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${prefs.visualAid ? 'border-kid-blue bg-blue-50 text-kid-blue' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <Eye size={20} />
                  <span className="font-semibold text-sm">Visual Aids</span>
                </button>
                <button 
                  onClick={() => updatePreferences('auditory')}
                  className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${prefs.auditory ? 'border-kid-green bg-green-50 text-kid-green' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <Ear size={20} />
                  <span className="font-semibold text-sm">Read Aloud</span>
                </button>
                <button 
                  onClick={() => updatePreferences('dyslexiaFont')}
                  className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${prefs.dyslexiaFont ? 'border-kid-yellow bg-yellow-50 text-yellow-600' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <span className="text-lg font-serif">Aa</span>
                  <span className="font-semibold text-sm">Dyslexia View</span>
                </button>
                <button 
                  onClick={() => updatePreferences('clearText')}
                  className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all ${prefs.clearText ? 'border-kid-pink bg-pink-50 text-kid-pink' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                  <Brain size={20} />
                  <span className="font-semibold text-sm">Clear & Calm</span>
                </button>
             </div>
          </div>
        )}

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6 scroll-smooth bg-slate-100/50">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex w-full ${msg.role === Role.USER ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex flex-col max-w-[85%] ${msg.role === Role.USER ? 'items-end' : 'items-start'}`}>
                <div
                  className={`
                    relative p-5 rounded-[2rem] text-lg font-medium shadow-sm transition-all
                    ${msg.role === Role.USER 
                      ? 'bg-indigo-500 text-white rounded-tr-none' 
                      : 'bg-white text-slate-700 rounded-tl-none border-2 border-indigo-100'
                    }
                  `}
                >
                  {msg.image && (
                    <div className="relative group">
                      <img 
                        src={msg.image} 
                        alt="Gemini Content" 
                        className={`max-w-full rounded-xl mb-3 border-4 ${msg.role === Role.MODEL ? 'border-kid-yellow shadow-lg' : 'border-white/20'}`} 
                      />
                      {msg.role === Role.MODEL && (
                        <button
                          onClick={() => downloadImage(msg.image!)}
                          className="absolute top-2 right-2 bg-white text-slate-700 p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-md hover:bg-slate-100"
                          title="Download Image"
                        >
                          <Download size={20} />
                        </button>
                      )}
                    </div>
                  )}
                  {msg.text && <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>}
                  
                  {msg.role === Role.MODEL && msg.text && (
                    <button 
                      onClick={() => playTTS(msg.id, msg.text)}
                      className={`absolute -bottom-10 left-0 p-2 rounded-full transition-colors ${isSpeaking === msg.id ? 'bg-kid-pink text-white animate-pulse' : 'bg-white text-indigo-400 hover:bg-indigo-50'}`}
                    >
                      <Volume2 size={24} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          
          {isLoading && (
            <div className="flex justify-start w-full">
              <div className="bg-white p-4 rounded-[2rem] rounded-tl-none border-2 border-indigo-100 flex items-center gap-2">
                <div className="w-3 h-3 bg-kid-blue rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                <div className="w-3 h-3 bg-kid-purple rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-3 h-3 bg-kid-pink rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white border-t border-slate-200">
          
          {/* Topic Suggestions */}
          {activeSubject?.suggestions && !isLoading && (
            <div className="mb-3 flex gap-2 overflow-x-auto pb-2 no-scrollbar">
              {activeSubject.suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(suggestion)}
                  className="flex-shrink-0 bg-slate-100 hover:bg-indigo-50 text-indigo-600 px-4 py-2 rounded-full text-sm font-semibold border border-indigo-100 transition-all whitespace-nowrap flex items-center gap-1.5"
                >
                  <Sparkles size={14} className="text-kid-yellow" />
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {selectedImage && (
            <div className="mb-4 relative inline-block">
               <div className="relative rounded-2xl overflow-hidden border-4 border-kid-blue w-24 h-24 shadow-md">
                 <img src={selectedImage} alt="Preview" className="w-full h-full object-cover" />
                 <button 
                   onClick={() => setSelectedImage(null)}
                   className="absolute top-0 right-0 bg-red-500 text-white p-1 rounded-bl-xl hover:bg-red-600"
                 >
                   <X size={16} />
                 </button>
               </div>
            </div>
          )}
          
          <div className="flex items-center gap-3 bg-slate-100 p-2 rounded-[2rem] border-2 border-slate-200 focus-within:border-kid-blue focus-within:ring-4 focus-within:ring-kid-blue/20 transition-all">
             <button
              onClick={() => fileInputRef.current?.click()}
              className="p-3 bg-white text-kid-blue rounded-full hover:bg-blue-50 transition-colors border border-slate-200"
              title="Upload Picture"
            >
              <ImageIcon size={24} />
            </button>
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleImageUpload}
              accept="image/*"
              className="hidden"
            />

            {/* Voice Input Button */}
            <button
              onClick={toggleVoiceInput}
              className={`p-3 rounded-full transition-colors border border-slate-200 ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-white text-kid-purple hover:bg-purple-50'}`}
              title="Voice Input"
            >
              <Mic size={24} />
            </button>

            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder={isListening ? "Listening..." : "Type something..."}
              className="flex-1 bg-transparent border-none outline-none text-slate-700 placeholder-slate-400 font-medium text-lg px-2"
              disabled={isLoading}
            />

            <button
              onClick={() => handleSendMessage(inputValue)}
              disabled={!inputValue.trim() && !selectedImage}
              className={`
                p-3 rounded-full text-white transition-all transform hover:scale-105 active:scale-95
                ${(!inputValue.trim() && !selectedImage) 
                  ? 'bg-slate-300 cursor-not-allowed' 
                  : 'bg-gradient-to-r from-kid-blue to-kid-purple shadow-lg shadow-indigo-200'
                }
              `}
            >
              <Send size={24} strokeWidth={2.5} />
            </button>
          </div>
          <div className="text-center mt-2">
            <p className="text-xs text-slate-400">GemJuniors can make mistakes. Check with a grown-up!</p>
          </div>
        </div>
      </div>
    );
  };

  // Main Render Flow
  if (!currentProfile) {
    if (isCreatingProfile || profiles.length === 0) {
      return <CreateProfileScreen />;
    }
    return <ProfileSelectionScreen />;
  }

  return currentMode ? renderChat() : renderHome();
};

export default App;