'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUp, BrainCircuit, MessageSquareText, Sparkles } from 'lucide-react';
import { askReflect } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import type { AskReflectResponse } from '@/lib/types';

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  citations?: string[];
  grounded?: boolean;
}

const suggestions = [
  'What should we check first during checkout pool exhaustion?',
  'Which fixes made our previous incidents worse?',
  'What decision should guide a checkout database change?',
];

export default function TeamChatPage() {
  const { error: toastError } = useToast();
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [incidentId, setIncidentId] = useState<string | undefined>();
  const nextId = useRef(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const currentIncidentId = params.get('incident') || undefined;
      if (currentIncidentId) {
        setIncidentId(currentIncidentId);
        setQuestion(`What should I know about incident ${currentIncidentId}?`);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const submitQuestion = async (value: string) => {
    const text = value.trim();
    if (!text || asking) return;

    setQuestion('');
    setMessages((current) => [...current, { id: nextId.current++, role: 'user', text }]);
    setAsking(true);
    try {
      const answer: AskReflectResponse = await askReflect(text, { incidentId });
      setMessages((current) => [
        ...current,
        {
          id: nextId.current++,
          role: 'assistant',
          text: answer.answer,
          citations: answer.citations,
          grounded: answer.grounded,
        },
      ]);
    } catch (cause) {
      console.error('Team chat memory query failed', cause);
      toastError('Could not send message', 'The team memory query failed. Try again.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-7rem)] w-full flex-col gap-6">
      <div>
        <div className="flex items-center gap-2 text-sm font-medium text-memory">
          <MessageSquareText className="h-4 w-4" />
          Team Chat
        </div>
        <h1 className="mt-2 text-3xl font-semibold text-text">Ask the team’s memory</h1>
        <p className="mt-1 text-sm text-text-muted">
          Query incident history, verified fixes, and decisions in plain language.
        </p>
        {incidentId && (
          <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-memory/20 bg-memory-soft px-3 py-1 text-xs font-medium text-memory">
            Asking about <Link href={`/incidents/${encodeURIComponent(incidentId)}`} className="font-mono underline">{incidentId}</Link>
          </p>
        )}
      </div>

      <Card className="flex flex-1 flex-col" padding="md">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-text">
            <BrainCircuit className="h-4 w-4 text-memory" />
            Precedent assistant
          </div>
          <Badge variant="memory" size="sm">Memory enabled</Badge>
        </div>

        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-memory-soft text-memory">
              <Sparkles className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-text">What should the team remember?</h2>
            <p className="mt-1 max-w-md text-sm text-text-muted">
              Ask about a service, incident pattern, prior decision, or safe next step.
            </p>
            <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void submitQuestion(suggestion)}
                  className="rounded-full border border-border bg-surface px-3 py-2 text-xs text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto py-5">
            {messages.map((message) => (
              <div key={message.id} className={message.role === 'user' ? 'ml-auto max-w-[85%]' : 'max-w-[90%]'}>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-text-faint">
                  {message.role === 'user' ? 'You' : 'Precedent'}
                </p>
                <div className={message.role === 'user'
                  ? 'rounded-xl rounded-tr-sm bg-primary px-4 py-3 text-sm text-white'
                  : 'rounded-xl rounded-tl-sm border border-border bg-surface-muted px-4 py-3 text-sm text-text'}>
                  {message.text}
                  {message.role === 'assistant' && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-2">
                      {message.citations && message.citations.length > 0 ? (
                        <>
                          <span className="text-[10px] font-medium text-text-muted">Incident sources</span>
                          {message.citations.map((citation) => (
                            <Link
                              key={`${message.id}-${citation}`}
                              href={`/incidents/${encodeURIComponent(citation)}`}
                              className="rounded-full border border-memory/20 bg-memory-soft px-2 py-0.5 font-mono text-[10px] font-medium text-memory hover:underline"
                            >
                              {citation}
                            </Link>
                          ))}
                          {message.grounded && <Badge variant="success" size="sm">Grounded</Badge>}
                        </>
                      ) : (
                        <span className="text-[10px] font-medium text-text-muted">
                          No relevant incident memory found
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {asking && <p className="text-xs text-text-muted">Searching team memory…</p>}
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submitQuestion(question);
          }}
          className="mt-4 flex items-end gap-2 rounded-xl border border-border bg-surface p-2 focus-within:border-primary"
        >
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void submitQuestion(question);
              }
            }}
            rows={1}
            placeholder="Message your team’s memory…"
            aria-label="Message team memory"
            className="max-h-32 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-text outline-none placeholder:text-text-faint"
          />
          <Button type="submit" variant="primary" size="sm" isLoading={asking} aria-label="Send message">
            <ArrowUp className="h-4 w-4 text-white" />
          </Button>
        </form>
        <p className="mt-2 text-center text-[10px] text-text-faint">Answers include memory citations when available.</p>
      </Card>
    </div>
  );
}
