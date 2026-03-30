"use client";

import { useState, useRef, useEffect } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const STARTER_QUESTIONS = [
  "Which brand offers the best value for money?",
  "Which brand has the worst durability complaints?",
  "Should I pick Safari or American Tourister under ₹4000?",
  "Which brand discounts the most aggressively?",
  "What's the best premium brand and why?",
];

export default function AIChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function ask(question: string) {
    if (!question.trim() || loading) return;
    setError(null);
    setInput("");

    const userMsg: Message = { role: "user", content: question };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setLoading(true);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          history: updated.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setMessages([...updated, { role: "assistant", content: data.answer }]);
    } catch (e: any) {
      setError(e.message);
      setMessages(updated.slice(0, -1)); // remove failed user message
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="rounded-2xl border flex flex-col overflow-hidden"
      style={{
        background: "var(--card)",
        borderColor: "var(--border)",
        height: "560px",
      }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b flex items-center gap-3 flex-shrink-0"
        style={{ borderColor: "var(--border)" }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0"
          style={{ background: "var(--accent)" }}
        >
          ✦
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">Ask the Data</p>
          <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
            Claude answers from real scraped Amazon India data
          </p>
        </div>
        <div
          className="ml-auto flex items-center gap-1.5 text-xs px-2 py-1 rounded-full"
          style={{ background: "#43e97b18", color: "#43e97b" }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
          claude-sonnet
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-xs text-center py-2" style={{ color: "var(--muted)" }}>
              Ask anything about the brands — powered by Claude
            </p>
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => ask(q)}
                className="w-full text-left px-4 py-3 rounded-xl text-xs border transition-all hover:border-accent"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                  color: "var(--muted)",
                }}
              >
                <span style={{ color: "var(--accent)" }}>↗ </span>
                {q}
              </button>
            ))}
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div
                className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold flex-shrink-0 mr-2 mt-0.5"
                style={{ background: "var(--accent)", fontSize: 10 }}
              >
                ✦
              </div>
            )}
            <div
              className="max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed"
              style={{
                background:
                  msg.role === "user"
                    ? "var(--accent)"
                    : "var(--surface)",
                color: msg.role === "user" ? "white" : "var(--text)",
                borderRadius:
                  msg.role === "user"
                    ? "18px 18px 4px 18px"
                    : "4px 18px 18px 18px",
              }}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start items-center gap-2">
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold flex-shrink-0"
              style={{ background: "var(--accent)", fontSize: 10 }}
            >
              ✦
            </div>
            <div
              className="rounded-2xl px-4 py-3 text-xs"
              style={{ background: "var(--surface)", borderRadius: "4px 18px 18px 18px" }}
            >
              <div className="flex gap-1.5 items-center" style={{ color: "var(--muted)" }}>
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                  style={{ background: "var(--accent)", animationDelay: "0ms" }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                  style={{ background: "var(--accent)", animationDelay: "150ms" }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                  style={{ background: "var(--accent)", animationDelay: "300ms" }}
                />
              </div>
            </div>
          </div>
        )}

        {error && (
          <div
            className="text-xs px-4 py-2 rounded-xl"
            style={{ background: "#ff658418", color: "#ff6584" }}
          >
            Error: {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div
        className="p-3 border-t flex gap-2 flex-shrink-0"
        style={{ borderColor: "var(--border)" }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask(input)}
          placeholder="Ask about brands, pricing, sentiment..."
          className="flex-1 px-4 py-2.5 rounded-xl text-xs outline-none border transition-colors"
          style={{
            background: "var(--surface)",
            borderColor: "var(--border)",
            color: "var(--text)",
          }}
          disabled={loading}
        />
        <button
          onClick={() => ask(input)}
          disabled={loading || !input.trim()}
          className="px-4 py-2.5 rounded-xl text-xs font-medium transition-all disabled:opacity-40"
          style={{ background: "var(--accent)", color: "white" }}
        >
          {loading ? "..." : "Ask"}
        </button>
      </div>
    </div>
  );
}
