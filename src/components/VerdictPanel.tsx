import {useState} from 'react';
import {Send} from 'lucide-react';
import type {FollowUpNote, TiebreakerVerdict} from '../types/decision';

interface VerdictPanelProps {
  verdict: TiebreakerVerdict;
  followUps: FollowUpNote[];
  isStressTesting: boolean;
  stressTestError: string | null;
  onRunStressTest: (question: string) => Promise<void>;
}

export function VerdictPanel({
  verdict,
  followUps,
  isStressTesting,
  stressTestError,
  onRunStressTest,
}: VerdictPanelProps) {
  const [followUpInput, setFollowUpInput] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = followUpInput.trim();
    if (!trimmed || isStressTesting) return;
    await onRunStressTest(trimmed);
    setFollowUpInput('');
  };

  return (
    <section
      id="verdict-section"
      className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden"
    >
      <div className="p-6 border-b border-[#E4E7EC]">
        <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Tiebreaker Verdict
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Synthesis of the defining trade-off, plus a space to stress-test what-if scenarios.
            </p>
          </div>
          <div className="text-sm font-medium text-[#1E40AF]">
            Current Edge: {verdict.leaningOptionLabel}
          </div>
        </div>
        {verdict.leaningRationale && (
          <p className="text-sm text-[#334155] mt-3 leading-relaxed max-w-3xl">
            {verdict.leaningRationale}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E4E7EC]">
        <div className="p-5">
          <div className="text-xs font-semibold text-[#475569] mb-1.5">
            Core Trade-off
          </div>
          <p className="text-sm text-[#0F172A] leading-relaxed">
            {verdict.coreTradeoff}
          </p>
        </div>

        <div className="p-5">
          <div className="text-xs font-semibold text-[#475569] mb-1.5">
            Key Deciding Question
          </div>
          <p className="text-sm text-[#0F172A] leading-relaxed">
            {verdict.decidingQuestion}
          </p>
        </div>

        <div className="p-5">
          <div className="text-xs font-semibold text-[#475569] mb-1.5">
            Recommended Next Step
          </div>
          <p className="text-sm text-[#0F172A] leading-relaxed">
            {verdict.recommendedValidation}
          </p>
        </div>
      </div>

      <div className="p-6 border-t border-[#E4E7EC] bg-[#F8FAFC] space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Stress-Test Your Choice
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Ask how a changed constraint, worst-case scenario, or new priority would shift this decision.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={followUpInput}
            onChange={(e) => setFollowUpInput(e.target.value)}
            placeholder="e.g., What if the startup takes 6 months longer to raise Series B?"
            aria-label="Stress-test follow-up question"
            className="flex-1 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1E40AF] focus:ring-2 focus:ring-[#1E40AF]/15"
          />
          <button
            type="submit"
            disabled={isStressTesting || !followUpInput.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isStressTesting ? 'Testing...' : 'Run Stress Test'}</span>
            {!isStressTesting && <Send className="w-3.5 h-3.5" />}
          </button>
        </form>

        {stressTestError && (
          <div
            role="alert"
            className="border border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B] rounded-lg px-3.5 py-2.5 text-xs"
          >
            {stressTestError}
          </div>
        )}

        {followUps.length > 0 && (
          <div className="space-y-3 pt-2">
            {followUps.map((note) => (
              <div
                key={note.id}
                className="bg-white border border-[#E4E7EC] rounded-lg p-4 space-y-1.5"
              >
                <div className="text-xs font-semibold text-[#1E40AF]">
                  Scenario: {note.question}
                </div>
                <p className="text-sm text-[#0F172A] leading-relaxed">
                  {note.answer}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
