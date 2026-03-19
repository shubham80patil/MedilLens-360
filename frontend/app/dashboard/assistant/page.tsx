"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Bot, Send, User, Trash2, Mic, MicOff } from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { getAuthHeaders } from "@/lib/auth";
import { API } from "@/lib/api";
import ReactMarkdown from "react-markdown";

// Types matching backend
type Message = {
    id: string;
    role: "user" | "assistant";
    content: string;
    timestamp?: Date;
};

export default function AssistantPage() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Voice input state
    const [isListening, setIsListening] = useState(false);
    const [voiceError, setVoiceError] = useState<string | null>(null);
    const recognitionRef = useRef<any>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Initialize Session & Load History
    useEffect(() => {
        const storedSessionId = localStorage.getItem("chatSessionId");
        if (storedSessionId) {
            setSessionId(storedSessionId);
            fetchHistory(storedSessionId);
        } else {
            // First time load - show welcome message if no history
            setMessages([
                {
                    id: "welcome",
                    role: "assistant",
                    content: "Hello! I'm your intelligent medical assistant. I can help answer questions about your prescriptions, side effects, or general health. How can I assist you today?",
                },
            ]);
        }
    }, []);

    // Auto-dismiss voice error after 4 seconds
    useEffect(() => {
        if (voiceError) {
            const timer = setTimeout(() => setVoiceError(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [voiceError]);

    const fetchHistory = async (id: string) => {
        try {
            const res = await fetch(`${API}/chat/history/${id}`, {
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                const history = await res.json();
                if (history.length > 0) {
                    setMessages(history.map((msg: any) => ({
                        id: msg.id.toString(),
                        role: msg.role,
                        content: msg.content,
                        timestamp: new Date(msg.timestamp)
                    })));
                } else {
                    setMessages([
                        {
                            id: "welcome",
                            role: "assistant",
                            content: "Hello! I'm your intelligent medical assistant. I can help answer questions about your prescriptions, side effects, or general health. How can I assist you today?",
                        },
                    ]);
                }
            }
        } catch (err) {
            console.error("Failed to load history", err);
        }
    };

    const handleSend = async () => {
        if (!input.trim()) return;

        const userMsg: Message = {
            id: Date.now().toString(),
            role: "user",
            content: input,
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMsg]);
        const currentInput = input;
        setInput("");
        setIsLoading(true);

        try {
            // Get patient profile from localStorage
            const savedProfile = localStorage.getItem("patientProfile");
            const patientProfile = savedProfile ? JSON.parse(savedProfile) : null;

            // Get extracted medicines from localStorage (if any)
            const medicines: any[] = [];

            const response = await fetch(`${API}/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                body: JSON.stringify({
                    message: currentInput,
                    session_id: sessionId,
                    patient_profile: patientProfile,
                    medicines: medicines,
                }),
            });

            if (!response.ok) {
                throw new Error("Failed to get response");
            }

            const data = await response.json();

            // Store new session ID if it was created
            if (data.session_id && data.session_id !== sessionId) {
                setSessionId(data.session_id);
                localStorage.setItem("chatSessionId", data.session_id);
            }

            const botMsg: Message = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: data.response,
                timestamp: new Date(),
            };

            setMessages((prev) => [...prev, botMsg]);
        } catch (error) {
            console.error(error);
            const errorMsg: Message = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: "I'm sorry, I encountered an error. Please make sure the backend server uses a valid OpenAI API Key.",
                timestamp: new Date(),
            };
            setMessages((prev) => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
        }
    };

    const clearHistory = () => {
        localStorage.removeItem("chatSessionId");
        setSessionId(null);
        setMessages([
            {
                id: "welcome",
                role: "assistant",
                content: "Chat history cleared. How can I help you today?",
                timestamp: new Date(),
            },
        ]);
    };

    // ── Voice Input (Web Speech API) ─────────────────────────────────────

    const toggleVoiceInput = useCallback(() => {
        // If already listening, stop
        if (isListening && recognitionRef.current) {
            recognitionRef.current.stop();
            return;
        }

        // Check browser support
        const SpeechRecognition =
            (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

        if (!SpeechRecognition) {
            setVoiceError("Voice input not supported in this browser. Please use Chrome or Edge.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognitionRef.current = recognition;

        recognition.lang = "en-US";
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
            setIsListening(true);
            setVoiceError(null);
        };

        recognition.onresult = (event: any) => {
            let transcript = "";
            for (let i = 0; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            setInput((prev) => {
                // If we had existing text, append with a space
                const base = prev.trimEnd();
                if (base && !transcript.startsWith(base)) {
                    return base + " " + transcript;
                }
                return transcript;
            });
        };

        recognition.onerror = (event: any) => {
            setIsListening(false);
            recognitionRef.current = null;

            switch (event.error) {
                case "not-allowed":
                    setVoiceError("Microphone access denied. Please allow microphone permission.");
                    break;
                case "no-speech":
                    setVoiceError("No speech detected. Please try again.");
                    break;
                case "network":
                    setVoiceError("Network error. Please check your connection.");
                    break;
                case "aborted":
                    // User stopped — not an error
                    break;
                default:
                    setVoiceError("Voice input error. Please try again.");
            }
        };

        recognition.onend = () => {
            setIsListening(false);
            recognitionRef.current = null;
        };

        try {
            recognition.start();
        } catch {
            setVoiceError("Could not start voice input. Please try again.");
            setIsListening(false);
        }
    }, [isListening]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.abort();
            }
        };
    }, []);

    return (
        <div className="flex h-[calc(100vh-5rem)] flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Medical Assistant</h1>
                    <p className="text-muted-foreground">
                        Ask questions about your medicines and health conditions.
                    </p>
                </div>
                {sessionId && (
                    <Button variant="outline" size="sm" onClick={clearHistory} className="text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4 mr-2" /> Clear History
                    </Button>
                )}
            </div>

            <Card className="flex-1 flex flex-col overflow-hidden border-primary/20 shadow-lg bg-background/50 backdrop-blur-sm card-accent">
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.map((msg) => (
                        <div
                            key={msg.id}
                            className={cn(
                                "flex w-full gap-2 md:max-w-[80%]",
                                msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
                            )}
                        >
                            <div
                                className={cn(
                                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                                    msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                                )}
                            >
                                {msg.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                            </div>
                            <div
                                className={cn(
                                    "rounded-lg px-4 py-2 text-sm shadow-sm",
                                    msg.role === "user"
                                        ? "bg-primary text-primary-foreground whitespace-pre-wrap"
                                        : "bg-card border markdown-body"
                                )}
                            >
                                {msg.role === "assistant" ? (
                                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                                ) : (
                                    msg.content
                                )}
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex w-full gap-2 md:max-w-[80%] mr-auto">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-muted text-foreground">
                                <Bot className="h-4 w-4" />
                            </div>
                            <div className="rounded-lg px-4 py-2 text-sm bg-card border flex items-center gap-2">
                                <span className="flex gap-1">
                                    <span className="h-1.5 w-1.5 bg-foreground/50 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                                    <span className="h-1.5 w-1.5 bg-foreground/50 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                                    <span className="h-1.5 w-1.5 bg-foreground/50 rounded-full animate-bounce"></span>
                                </span>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                <div className="p-4 border-t bg-background/50">
                    {/* Voice error message */}
                    {voiceError && (
                        <div className="mb-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                            <MicOff className="h-3.5 w-3.5 shrink-0" />
                            {voiceError}
                        </div>
                    )}

                    {/* Listening indicator */}
                    {isListening && (
                        <div className="mb-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 text-primary text-xs font-medium flex items-center gap-2">
                            <span className="relative flex h-2.5 w-2.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                            </span>
                            Listening... Speak now
                        </div>
                    )}

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleSend();
                        }}
                        className="flex gap-2"
                    >
                        <input
                            className="flex-1 min-h-[44px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            placeholder={isListening ? "Listening..." : "Ask about your medicines..."}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={isLoading}
                        />

                        {/* Voice Input Button */}
                        <Button
                            type="button"
                            size="icon"
                            variant={isListening ? "destructive" : "outline"}
                            onClick={toggleVoiceInput}
                            disabled={isLoading}
                            title={isListening ? "Stop listening" : "Voice input"}
                            className={cn(
                                "shrink-0 transition-all",
                                isListening && "animate-pulse ring-2 ring-red-300 ring-offset-2"
                            )}
                        >
                            {isListening ? (
                                <MicOff className="h-4 w-4" />
                            ) : (
                                <Mic className="h-4 w-4" />
                            )}
                            <span className="sr-only">{isListening ? "Stop voice input" : "Start voice input"}</span>
                        </Button>

                        {/* Send Button */}
                        <Button type="submit" size="icon" disabled={isLoading || !input.trim()}>
                            <Send className="h-4 w-4" />
                            <span className="sr-only">Send</span>
                        </Button>
                    </form>
                </div>
            </Card>
        </div>
    );
}
