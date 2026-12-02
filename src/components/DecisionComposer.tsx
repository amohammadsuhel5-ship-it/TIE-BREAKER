import {Plus, Trash2, ArrowRight} from 'lucide-react';
import type {AnalysisFramework} from '../types/decision';
import {STARTER_SCENARIOS, type StarterScenario} from '../data/starterDecisions';

interface DecisionComposerProps {
  question: string;
  options: string[];
  context: string;
  preferredFramework: AnalysisFramework;
  isAnalyzing: boolean;
  errorMessage: string | null;
  hasActiveDecision: boolean;
  onQuestionChange: (value: string) => void;
  onOptionsChange: (options: string[]) => void;
  onContextChange: (value: string) => void;
  onPreferredFrameworkChange: (framework: AnalysisFramework) => void;
  onSelectScenario: (scenario: StarterScenario) => void;
  onSubmit: () => void;
  onCancelEdit?: () => void;
}

const FRAMEWORK_OPTIONS: {id: AnalysisFramework; label: string; hint: string}[] = [
  {id: 'pros_cons', label: 'Pros & Cons', hint: 'Weighted list'},
  {id: 'comparison', label: 'Comparison Table', hint: 'Criteria matrix'},
  {id: 'swot', label: 'SWOT Analysis', hint: '2×2 strategic grid'},
];

export function DecisionComposer({
  question,
  options,
  context,
  preferredFramework,
  isAnalyzing,
  errorMessage,
  hasActiveDecision,
  onQuestionChange,
  onOptionsChange,
  onContextChange,
  onPreferredFrameworkChange,
  onSelectScenario,
  onSubmit,
  onCancelEdit,
}: DecisionComposerProps) {
  const handleOptionEdit = (index: number, value: string) => {
    const next = [...options];
    next[index] = value;
    onOptionsChange(next);
  };

  const handleAddOption = () => {
    if (options.length >= 4) return;
    onOptionsChange([...options, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) return;
    onOptionsChange(options.filter((_, i) => i !== index));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 lg:p-8">
      <div className="flex flex-col gap-2 mb-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
            Frame your decision
          </h1>
          {hasActiveDecision && onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] border border-[#E4E7EC] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back to Analysis
            </button>
          )}
        </div>
        <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
          Describe the choice you are weighing. The Tiebreaker builds an interactive pros and cons list, a weighted comparison table, and a SWOT analysis side by side.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 border border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B] rounded-lg px-4 py-3 text-sm"
        >
          <span className="font-semibold">Unable to analyze: </span>
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="space-y-6">
        <div>
          <label
            htmlFor="decision-question"
            className="block text-sm font-medium text-[#0F172A] mb-2"
          >
            What decision do you need to make?
          </label>
          <textarea
            id="decision-question"
            rows={2}
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            placeholder="e.g., Should I accept a job offer in another city or stay in my current role?"
            className="w-full rounded-lg border border-[#D0D5DD] bg-white px-4 py-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1E40AF] focus:ring-2 focus:ring-[#1E40AF]/15 transition-colors resize-y"
            required
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#0F172A]">
                Options to compare
              </span>
              <span className="text-xs text-[#64748B]">
                Optional — AI infers paths if left blank
              </span>
            </div>
            <div className="space-y-2.5">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-6 text-xs font-mono text-[#64748B] tabular-nums shrink-0">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => handleOptionEdit(idx, e.target.value)}
                    placeholder={`Option ${String.fromCharCode(65 + idx)} (e.g., ${
                      idx === 0 ? 'Accept the new offer' : 'Stay and negotiate raise'
                    })`}
                    aria-label={`Option ${idx + 1}`}
                    className="flex-1 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1E40AF] focus:ring-2 focus:ring-[#1E40AF]/15 transition-colors"
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      aria-label={`Remove option ${idx + 1}`}
                      className="p-2.5 text-[#64748B] hover:text-[#DC2626] rounded-lg hover:bg-[#F8FAFC] transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {options.length < 4 && (
              <button
                type="button"
                onClick={handleAddOption}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] hover:text-[#1E3A8A] py-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add another option
              </button>
            )}
          </div>

          <div className="lg:col-span-5 space-y-2">
            <label
              htmlFor="decision-context"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Priorities, budget, or constraints
            </label>
            <textarea
              id="decision-context"
              rows={4}
              value={context}
              onChange={(e) => onContextChange(e.target.value)}
              placeholder="What matters most? (e.g., timeline, budget ceiling, risk tolerance, career growth, family priorities)"
              className="w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1E40AF] focus:ring-2 focus:ring-[#1E40AF]/15 transition-colors resize-y"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#E4E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <span className="text-xs font-medium text-[#475569] whitespace-nowrap shrink-0">
              Start on view:
            </span>
            <div
              role="group"
              aria-label="Preferred starting framework"
              className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-lg border border-[#E4E7EC]"
            >
              {FRAMEWORK_OPTIONS.map((fw) => {
                const active = preferredFramework === fw.id;
                return (
                  <button
                    key={fw.id}
                    type="button"
                    onClick={() => onPreferredFrameworkChange(fw.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {fw.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={isAnalyzing || question.trim().length < 4}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isAnalyzing ? 'Analyzing Options...' : 'Analyze Decision'}</span>
            {!isAnalyzing && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </form>

      {!hasActiveDecision && (
        <div className="mt-8 pt-6 border-t border-[#E4E7EC]">
          <p className="text-xs font-medium text-[#64748B] mb-3">
            Try a realistic scenario to explore the workspace
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {STARTER_SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                onClick={() => onSelectScenario(scenario)}
                className="text-left p-3.5 rounded-lg border border-[#E4E7EC] hover:border-[#1E40AF]/40 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
              >
                <div className="text-sm font-medium text-[#0F172A] mb-1">
                  {scenario.label}
                </div>
                <div className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                  {scenario.question}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
