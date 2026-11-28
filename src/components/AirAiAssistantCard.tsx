import { useState } from 'react';
import { MessageSquare, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { askAirAi, type AskAiResult } from '../lib/apiClient';
import type { AirQualityData, PlanItem, UserProfile } from '../types/air';

interface AirAiAssistantCardProps {
  airData: AirQualityData | null;
  profile: UserProfile;
  plans: PlanItem[];
}

const STARTER_PROMPTS = [
  'How can my family cut winter smog exposure today?',
  'What low-cost indoor air quality hacks fit today’s conditions?',
  'Which sustainable commute or routine swap has the biggest impact?',
];

export function AirAiAssistantCard({ airData, profile, plans }: AirAiAssistantCardProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAsked, setLastAsked] = useState<string | null>(null);
  const [result, setResult] = useState<AskAiResult | null>(null);
  const [modelName, setModelName] = useState<string | null>(null);

  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (trimmed.length < 2) {
      setError('Please enter a question about winter smog, indoor air hacks, low-emission routines, or daily planning.');
      return;
    }

    setLoading(true);
    setError(null);
    setLastAsked(trimmed);

    try {
      const res = await askAirAi({
        question: trimmed,
        airData,
        profile,
        plans,
      });
      setResult(res.result);
      setModelName(res.model);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Ask BreatheRight.ai.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitQuestion(question);
  };

  return (
    <section
      aria-label="Ask BreatheRight.ai air quality assistant"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <span>Ask BreatheRight.ai</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tailored guidance for winter smog, low-emission daily routines, indoor air hacks, sustainable alternatives, and direct impact around {airData?.location.name || profile.homeLocation.name}.
          </p>
        </div>
        <span className="text-[11px] font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md px-2.5 py-1 whitespace-nowrap">
          Air & Health Scope Only
        </span>
      </div>

      {/* Starter topic prompts */}
      <div className="flex flex-wrap items-center gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void submitQuestion(prompt)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors text-left disabled:opacity-60"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1">
          <label htmlFor="ai-topic-question" className="sr-only">
            Ask a question about winter smog, indoor air quality hacks, sustainable alternatives, or daily planning
          </label>
          <input
            id="ai-topic-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={500}
            placeholder="Ask about winter smog, indoor air hacks, low-emission swaps, or routines..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors min-h-[42px] whitespace-nowrap disabled:opacity-60"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{loading ? 'Thinking...' : 'Ask AI'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
          {error}
        </div>
      )}

      {result && (
        <div
          data-testid="ai-topic-response"
          aria-live="polite"
          className={`rounded-xl p-4 border space-y-3 ${
            result.onTopic
              ? 'bg-[#f6f9f8] border-teal-200'
              : 'bg-amber-50 border-amber-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
              {result.onTopic ? (
                <MessageSquare className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              )}
              <span>
                {result.onTopic
                  ? `Answer${modelName ? ` · ${modelName}` : ''}`
                  : 'Off-topic guard · Air & planning topics only'}
              </span>
            </span>
            {lastAsked && (
              <span className="text-[11px] text-slate-500 truncate max-w-md">
                “{lastAsked}”
              </span>
            )}
          </div>

          <p className="text-sm text-slate-800 leading-relaxed">{result.answer}</p>

          {result.onTopic && result.directImpact && (
            <div className="rounded-lg bg-white border border-teal-200/80 px-3.5 py-2.5 text-xs text-slate-700">
              <span className="font-semibold text-teal-900">Direct impact of these choices: </span>
              <span>{result.directImpact}</span>
            </div>
          )}

          {result.practicalSteps.length > 0 && (
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-5">
              {result.practicalSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          )}

          {result.suggestedFollowUps.length > 0 && (
            <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Related questions:</span>
              {result.suggestedFollowUps.map((follow) => (
                <button
                  key={follow}
                  type="button"
                  disabled={loading}
                  onClick={() => void submitQuestion(follow)}
                  className="px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-white hover:bg-teal-50 border border-teal-200 rounded-md transition-colors text-left"
                >
                  {follow}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
