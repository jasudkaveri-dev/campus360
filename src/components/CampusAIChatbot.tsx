import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Mic, MicOff, Send, Volume2, VolumeX, X, ArrowUpRight, AlertCircle } from 'lucide-react';
import { Robot3DAvatar, type RobotState } from './three/Robot3DAvatar';
import { apiFetch } from '../api';
import type { CampusUser, ModuleId } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedModule?: ModuleId | null;
  suggestedLabel?: string | null;
  warning?: string;
}

interface CampusAIChatbotProps {
  user: CampusUser | null;
  onNavigate: (module: ModuleId) => void;
}

const SAMPLE_PROMPTS = [
  "What are today's college notices?",
  'What is today’s canteen menu?',
  'What are the bus timings & how to register?',
  'आज कॉलेज के नोटिस और कैंटीन मेनू क्या हैं?',
  'How can I apply for scholarships?',
  'How do I report a washroom problem?',
  'Where is the AI computer lab?',
];

export const CampusAIChatbot: React.FC<CampusAIChatbotProps> = ({ user, onNavigate }) => {
  const [open, setOpen] = useState(false);
  const [robotState, setRobotState] = useState<RobotState>('idle');
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [listening, setListening] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! I am CAMPUS360 AI — your Smart Campus Companion for Suryodaya College of Engineering & Technology. Ask me in English or हिंदी about notices, bus timings, canteen menu, scholarships, attendance, labs, or campus support!',
      suggestedModule: 'notices',
      suggestedLabel: 'View Today’s Notices',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<unknown>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const speakReply = (text: string) => {
    if (!voiceOutput || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*•#]/g, ''));
    const hasDevanagari = /[\u0900-\u097F]/.test(text);
    utterance.lang = hasDevanagari ? 'hi-IN' : 'en-IN';
    utterance.rate = 1.03;
    utterance.onstart = () => setRobotState('speaking');
    utterance.onend = () => setRobotState('idle');
    utterance.onerror = () => setRobotState('idle');
    window.speechSynthesis.speak(utterance);
  };

  const sendQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || robotState === 'thinking') return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setRobotState('thinking');

    try {
      const data = await apiFetch<{
        reply: string;
        suggestedModule: ModuleId | null;
        suggestedLabel: string | null;
        aiWarning?: string;
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          history: nextHistory.slice(-7).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        suggestedModule: data.suggestedModule || null,
        suggestedLabel: data.suggestedLabel || null,
        warning: data.aiWarning,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setRobotState('speaking');
      speakReply(data.reply);
      if (!voiceOutput) {
        window.setTimeout(() => setRobotState('idle'), 2400);
      }
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach CAMPUS360 AI right now.',
        },
      ]);
      setRobotState('idle');
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => Record<string, unknown>; webkitSpeechRecognition?: new () => Record<string, unknown> })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => Record<string, unknown> }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          id: `mic-${Date.now()}`,
          role: 'assistant',
          text: 'Browser speech recognition is not supported on this device. Please type your question in English or Hindi below.',
        },
      ]);
      return;
    }

    if (listening && recognitionRef.current) {
      (recognitionRef.current as { stop: () => void }).stop();
      setListening(false);
      setRobotState('idle');
      return;
    }

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setListening(false);
      if (transcript.trim()) {
        sendQuestion(transcript);
      } else {
        setRobotState('idle');
      }
    };
    rec.onerror = () => {
      setListening(false);
      setRobotState('idle');
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setListening(true);
    setRobotState('listening');
    rec.start();
  };

  return (
    <>
      {/* Floating Assistant Launcher */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open CAMPUS360 AI Robot Companion"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-3 pr-4 pl-2 py-1.5 rounded-2xl bg-slate-900 dark:bg-[#0B162C] text-white border border-cyan-500/40 shadow-2xl hover:border-cyan-400 transition-transform hover:-translate-y-0.5"
        >
          <Robot3DAvatar state="idle" size={54} />
          <div className="text-left">
            <div className="text-xs font-semibold text-cyan-400">CAMPUS360 AI</div>
            <div className="text-xs text-slate-300">Ask in English / हिंदी</div>
          </div>
        </button>
      )}

      {/* Interactive 3D Robot Companion Panel */}
      {open && (
        <div className="fixed bottom-4 right-4 z-50 w-[94vw] max-w-[420px] h-[590px] max-h-[85vh] rounded-2xl bg-white dark:bg-[#0A1326] border border-slate-200 dark:border-slate-700/80 shadow-2xl flex flex-col overflow-hidden">
          {/* Header with Live 3D Robot Character */}
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 dark:bg-[#070E1E] text-white border-b border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <Robot3DAvatar state={robotState} size={64} />
              <div className="min-w-0">
                <div className="text-sm font-semibold tracking-tight truncate">CAMPUS360 AI</div>
                <div className="text-xs text-cyan-400 truncate">
                  {robotState === 'thinking'
                    ? 'Querying SCET Campus Database...'
                    : robotState === 'listening'
                    ? 'Listening to your voice...'
                    : robotState === 'speaking'
                    ? 'Answering...'
                    : user
                    ? `Signed in · ${user.full_name.split(' ')[0]}`
                    : 'Your Smart Campus Companion'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => {
                  if (voiceOutput && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                  setVoiceOutput((v) => !v);
                }}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                title={voiceOutput ? 'Mute Voice Readout' : 'Enable Voice Readout'}
              >
                {voiceOutput ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                title="Close Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50 dark:bg-[#0A1326]">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {m.text}

                  {m.warning && (
                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-start gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{m.warning}</span>
                    </div>
                  )}

                  {m.suggestedModule && m.suggestedLabel && (
                    <button
                      onClick={() => {
                        onNavigate(m.suggestedModule!);
                      }}
                      className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/25 font-medium text-xs transition-colors"
                    >
                      <span>{m.suggestedLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {robotState === 'thinking' && (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <MessageSquare className="w-3.5 h-3.5 text-cyan-500" />
                <span>Retrieving verified SCET records...</span>
              </div>
            )}
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1830] flex items-center gap-1.5 overflow-x-auto">
            {SAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                onClick={() => sendQuestion(prompt)}
                className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-3 bg-white dark:bg-[#091122] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                listening
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Voice Input (English / Hindi)"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about notices, bus, canteen, attendance..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || robotState === 'thinking'}
              className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors shrink-0"
              title="Send Question"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
