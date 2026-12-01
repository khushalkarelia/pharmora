import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Sparkles,
  Bot,
  Send,
  MessageSquare,
  ShieldCheck,
  RefreshCw,
  Globe,
  HelpCircle
} from 'lucide-react';
import { pharmoraApi } from '../../services/api';
import { NavTab } from '../layout/Sidebar';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  lang?: string;
  actionType?: string;
  timestamp: string;
}

interface VoiceAssistantWidgetProps {
  onNavigate?: (tab: NavTab) => void;
}

export const VoiceAssistantWidget: React.FC<VoiceAssistantWidgetProps> = ({ onNavigate }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [inputQuery, setInputQuery] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [selectedLang, setSelectedLang] = useState<string>('auto'); // 'auto', 'hi-IN', 'en-US'
  
  // Conversational Memory: Tracks active medicine across turn-by-turn follow-up questions
  const [activeMedicineContext, setActiveMedicineContext] = useState<string | null>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: "Hello! I am Pharmora, your personal medicine assistant. आप मुझसे हिंदी या English में किसी भी दवा, उसके उपयोग, साइड इफेक्ट्स या कीमत के बारे में पूछ सकते हैं!",
      lang: 'en-US',
      actionType: 'general_advice',
      timestamp: 'Just now',
    },
  ]);

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Initialize Speech Recognition & Synthesis
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = selectedLang === 'hi-IN' ? 'hi-IN' : 'en-IN';

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event: any) => {
          const current = event.resultIndex;
          const text = event.results[current][0].transcript;
          setTranscript(text);
          setInputQuery(text);
        };

        recognition.onerror = (event: any) => {
          console.warn('Speech recognition error:', event.error);
          setIsListening(false);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
      }

      if ('speechSynthesis' in window) {
        synthRef.current = window.speechSynthesis;
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, [selectedLang]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Multilingual Speech Synthesis (Speaks in Hindi, English, Spanish, etc.)
  const speakText = (text: string, targetLang: string = 'en-US') => {
    if (!voiceEnabled || !synthRef.current) return;
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = targetLang.startsWith('hi') ? 0.95 : 1.0;
    utterance.pitch = 1.0;

    const voices = synthRef.current.getVoices();
    const langPrefix = targetLang.split('-')[0];

    const matchedVoice = voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()) ||
        v.lang.replace('_', '-').toLowerCase() === targetLang.toLowerCase()
    );

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    synthRef.current.speak(utterance);
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. You can type your question directly below.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      if (synthRef.current) synthRef.current.cancel();
      setTranscript('');

      if (selectedLang === 'hi-IN') {
        recognitionRef.current.lang = 'hi-IN';
      } else {
        recognitionRef.current.lang = 'en-IN';
      }

      try {
        recognitionRef.current.start();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleSendQuery = async (queryText?: string) => {
    const q = (queryText || inputQuery).trim();
    if (!q || isProcessing) return;

    if (recognitionRef.current) recognitionRef.current.stop();
    setIsListening(false);

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setTranscript('');
    setIsProcessing(true);

    try {
      // Pass the active medicine memory context to backend
      const res = await pharmoraApi.askVoiceAssistant(q, selectedLang, activeMedicineContext);

      // Save context for loop follow-ups (e.g. Lipitor, Dolo, etc.)
      if (res.current_medicine_context) {
        setActiveMedicineContext(res.current_medicine_context);
      }

      // Execute voice-controlled app navigation if requested
      if (res.navigation_tab && onNavigate) {
        onNavigate(res.navigation_tab as NavTab);
      }

      const aiMsg: Message = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: res.spoken_reply,
        lang: res.detected_lang || 'en-US',
        actionType: res.action_type,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
      speakText(res.spoken_reply, res.detected_lang || 'en-US');
    } catch (err: any) {
      console.error(err);
      const errorMsg: Message = {
        id: `ai-err-${Date.now()}`,
        sender: 'assistant',
        text: 'I am Pharmora. I had trouble connecting to the medicine database. Please ensure backend server is active.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  const SAMPLE_QUESTIONS = [
    { label: 'हिंदी: डोलो की कीमत', query: 'डोलो 650 कितने रुपये की आती है?' },
    { label: 'हिंदी: आज की दवा', query: 'आज मुझे कौनसी दवा लेनी है?' },
    { label: 'Check Cabinet', query: 'Check my medicine cabinet for expired meds' },
    { label: 'Open Scanner', query: 'Open medicine scanner' },
    { label: 'Hinglish: Lipitor', query: 'Lipitor kis kaam aati hai?' },
  ];

  return (
    <>
      {/* Floating Action Trigger Button */}
      <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3">
        {!isOpen && (
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-white/60 text-[#2B4EB8] text-[12px] font-bold animate-bounce">
            <Sparkles className="w-4 h-4 text-[#3E62D8]" />
            <span>Pharmora AI Assistant</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Open Pharmora AI Assistant"
          className="relative flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-tr from-[#2563EB] via-[#3B82F6] to-[#06B6D4] text-white shadow-[0_8px_28px_rgba(37,99,235,0.45)] hover:scale-105 active:scale-95 transition-all cursor-pointer ring-4 ring-white/50"
        >
          {isOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <>
              <Bot className="w-7 h-7" />
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 ring-2 ring-white"></span>
              </span>
            </>
          )}
        </button>
      </div>

      {/* Slide-out Multilingual Voice Assistant Panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 w-[92vw] sm:w-[430px] max-h-[82vh] h-[640px] flex flex-col rounded-[28px] bg-white/98 backdrop-blur-2xl shadow-[0_20px_60px_rgba(15,23,42,0.22)] border border-white/80 overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-300">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white p-4 sm:p-5 flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                <Bot className="w-6 h-6" />
                {isSpeaking && (
                  <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-400 rounded-full ring-2 ring-[#2563EB] animate-pulse" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-extrabold text-[16px] leading-tight tracking-tight">Pharmora</h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-400/30 text-emerald-200 uppercase tracking-wider">
                    Voice AI
                  </span>
                </div>
                <p className="text-[11px] text-white/85 flex items-center gap-1 mt-0.5">
                  <Globe className="w-3.5 h-3.5 text-cyan-300" />
                  {activeMedicineContext ? (
                    <span className="font-semibold text-emerald-200">Discussing: {activeMedicineContext}</span>
                  ) : (
                    <span>हिंदी • English • Continuous Memory</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Language Selector Dropdown */}
              <select
                value={selectedLang}
                onChange={(e) => setSelectedLang(e.target.value)}
                className="bg-white/20 text-white text-[11px] font-bold rounded-lg px-2 py-1 border border-white/30 focus:outline-none cursor-pointer"
                title="Select language"
              >
                <option value="auto" className="text-gray-800">Auto (ऑटो)</option>
                <option value="hi-IN" className="text-gray-800">हिंदी (Hindi)</option>
                <option value="en-US" className="text-gray-800">English</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  if (synthRef.current) synthRef.current.cancel();
                  setVoiceEnabled(!voiceEnabled);
                }}
                className="p-1.5 rounded-xl hover:bg-white/15 text-white transition-colors cursor-pointer"
                title={voiceEnabled ? 'Mute Voice' : 'Enable Voice'}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-red-300" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/15 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Preset Queries Bar */}
          <div className="px-4 py-2 bg-[#F8FAFD] border-b border-gray-100 flex items-center gap-1.5 overflow-x-auto text-[11px] whitespace-nowrap">
            <span className="font-bold text-gray-400 uppercase text-[10px] shrink-0">Try Asking:</span>
            {SAMPLE_QUESTIONS.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendQuery(item.query)}
                className="px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-[#3B82F6] hover:text-[#2563EB] text-gray-600 transition-colors cursor-pointer shadow-xs"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Chat Messages Timeline */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {messages.map((msg) => {
              const isAi = msg.sender === 'assistant';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isAi ? 'justify-start' : 'justify-end'}`}
                >
                  {isAi && (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#3B82F6] to-[#06B6D4] text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                      <Bot className="w-4.5 h-4.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl p-3.5 text-[12.5px] leading-relaxed shadow-sm ${
                      isAi
                        ? 'bg-[#F8FAFD] text-[#1E293B] border border-[#E5EBF8]'
                        : 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white font-medium'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    <div
                      className={`text-[10px] mt-1.5 flex items-center justify-between gap-2 ${
                        isAi ? 'text-gray-400' : 'text-white/70'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{msg.timestamp}</span>
                        {isAi && msg.lang && (
                          <span className="px-1.5 py-0.2 rounded bg-blue-100 text-[#2563EB] text-[9.5px] font-bold">
                            {msg.lang.startsWith('hi') ? 'हिंदी Voice' : 'English Voice'}
                          </span>
                        )}
                      </div>
                      {isAi && (
                        <button
                          type="button"
                          onClick={() => speakText(msg.text, msg.lang || 'en-US')}
                          className="hover:text-[#2563EB] cursor-pointer"
                          title="Replay Voice in native language"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {isProcessing && (
              <div className="flex items-center gap-2 text-gray-400 text-[12px] p-2">
                <RefreshCw className="w-4 h-4 animate-spin text-[#3B82F6]" />
                <span>Pharmora जानकारी ढूंढ रहा है (Retrieving medical data)...</span>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Voice Wave Animation Strip when Listening / Speaking */}
          {(isListening || isSpeaking) && (
            <div className="px-4 py-2 bg-gradient-to-r from-[#EEF2FF] to-[#E0F2FE] border-t border-blue-100 flex items-center justify-between text-[11.5px] font-semibold text-[#2563EB]">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-0.5">
                  <span className="w-1 h-3 bg-[#2563EB] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1 h-5 bg-[#2563EB] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1 h-4 bg-[#2563EB] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  <span className="w-1 h-2 bg-[#2563EB] rounded-full animate-bounce" style={{ animationDelay: '450ms' }} />
                </div>
                <span>
                  {isListening
                    ? selectedLang === 'hi-IN'
                      ? 'आपकी आवाज़ सुन रहे हैं...'
                      : 'Listening to your voice...'
                    : 'Pharmora बोल रहा है (Speaking answer)...'}
                </span>
              </div>
              {isListening && transcript && (
                <span className="text-gray-500 italic truncate max-w-[170px]">"{transcript}"</span>
              )}
            </div>
          )}

          {/* Input & Microphone Bar */}
          <div className="p-3 sm:p-4 bg-white border-t border-gray-100 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleListening}
              className={`relative flex items-center justify-center w-11 h-11 rounded-2xl transition-all cursor-pointer ${
                isListening
                  ? 'bg-red-500 text-white shadow-lg animate-pulse ring-4 ring-red-200'
                  : 'bg-[#EEF2FF] text-[#2563EB] hover:bg-[#E0E7FF]'
              }`}
              title={isListening ? 'Stop Listening' : 'Click to Speak'}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendQuery()}
              placeholder={
                isListening
                  ? 'सुन रहे हैं... (Listening...)'
                  : activeMedicineContext
                  ? `${activeMedicineContext} के बारे में कुछ भी पूछें (कीमत, खुराक, आदि)...`
                  : 'Ask Pharmora any medicine question...'
              }
              className="flex-1 px-4 py-2.5 rounded-2xl bg-[#F8FAFD] border border-gray-200 text-[13px] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30"
            />

            <button
              type="button"
              onClick={() => handleSendQuery()}
              disabled={!inputQuery.trim() || isProcessing}
              className="flex items-center justify-center w-11 h-11 rounded-2xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-md cursor-pointer shrink-0"
              title="Send Message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
