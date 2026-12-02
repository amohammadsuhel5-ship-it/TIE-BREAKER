import {useState} from 'react';
import {Minus, Plus, Trash2} from 'lucide-react';
import type {
  ComparisonCriterion,
  DecisionOption,
  FitRating,
} from '../types/decision';

interface ComparisonTableViewProps {
  options: DecisionOption[];
  criteria: ComparisonCriterion[];
  isAddingCriterion: boolean;
  criterionError: string | null;
  onUpdateWeight: (criterionId: string, weight: number) => void;
  onRemoveCriterion: (criterionId: string) => void;
  onAddCriterion: (criterionName: string) => Promise<void>;
}

const FIT_META: Record<FitRating, {label: string; className: string}> = {
  strong: {
    label: 'Strong fit',
    className: 'text-[#15803D]',
  },
  balanced: {
    label: 'Balanced',
    className: 'text-[#475569]',
  },
  tradeoff: {
    label: 'Trade-off',
    className: 'text-[#B45309]',
  },
};

export function ComparisonTableView({
  options,
  criteria,
  isAddingCriterion,
  criterionError,
  onUpdateWeight,
  onRemoveCriterion,
  onAddCriterion,
}: ComparisonTableViewProps) {
  const [newCriterionName, setNewCriterionName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCriterionName.trim();
    if (!trimmed || isAddingCriterion) return;
    await onAddCriterion(trimmed);
    setNewCriterionName('');
  };

  const maxPossibleWeighted = criteria.reduce((sum, c) => sum + c.weight * 5, 0);

  const optionTotals = options.map((opt) => {
    const total = criteria.reduce((sum, c) => {
      const cell = c.cells.find((item) => item.optionId === opt.id);
      return sum + (cell ? cell.score * c.weight : 0);
    }, 0);
    return {optionId: opt.id, label: opt.label, total};
  });

  const highestTotal = Math.max(...optionTotals.map((t) => t.total), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">
            Weighted Comparison Table
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Adjust criterion priority weights (1×–5×) to test how your personal priorities shift the totals.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 w-full sm:w-auto"
        >
          <input
            type="text"
            value={newCriterionName}
            onChange={(e) => setNewCriterionName(e.target.value)}
            placeholder="Add criterion (e.g., Commute time)..."
            aria-label="Add custom comparison criterion"
            className="flex-1 sm:w-64 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1E40AF]"
          />
          <button
            type="submit"
            disabled={isAddingCriterion || !newCriterionName.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAddingCriterion ? 'Evaluating...' : 'Evaluate Criterion'}</span>
          </button>
        </form>
      </div>

      {criterionError && (
        <div
          role="alert"
          className="border border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B] rounded-lg px-4 py-2.5 text-xs"
        >
          {criterionError}
        </div>
      )}

      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC]">
                <th className="py-3 px-4 text-xs font-semibold text-[#475569] min-w-[210px]">
                  Criterion
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-[#475569] text-right whitespace-nowrap w-[124px]">
                  Priority Weight
                </th>
                {options.map((opt) => (
                  <th
                    key={opt.id}
                    className="py-3 px-4 text-xs font-semibold text-[#0F172A] min-w-[220px]"
                  >
                    {opt.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {criteria.map((criterion) => (
                <tr
                  key={criterion.id}
                  className="hover:bg-[#F8FAFC]/70 transition-colors align-top"
                >
                  <td className="py-3.5 px-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium text-[#0F172A]">
                          {criterion.name}
                        </div>
                        {criterion.description && (
                          <div className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                            {criterion.description}
                          </div>
                        )}
                      </div>
                      {criterion.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCriterion(criterion.id)}
                          aria-label={`Remove ${criterion.name}`}
                          className="p-1 text-[#94A3B8] hover:text-[#DC2626] rounded cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1 border border-[#E4E7EC] rounded-md bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWeight(
                            criterion.id,
                            Math.max(1, criterion.weight - 1),
                          )
                        }
                        disabled={criterion.weight <= 1}
                        aria-label={`Decrease weight for ${criterion.name}`}
                        className="p-1 text-[#64748B] hover:text-[#0F172A] disabled:opacity-35 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-mono font-medium text-[#0F172A] tabular-nums">
                        {criterion.weight}×
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateWeight(
                            criterion.id,
                            Math.min(5, criterion.weight + 1),
                          )
                        }
                        disabled={criterion.weight >= 5}
                        aria-label={`Increase weight for ${criterion.name}`}
                        className="p-1 text-[#64748B] hover:text-[#0F172A] disabled:opacity-35 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </td>

                  {options.map((opt) => {
                    const cell = criterion.cells.find(
                      (c) => c.optionId === opt.id,
                    );
                    const fitInfo = cell ? FIT_META[cell.fit] : FIT_META.balanced;

                    return (
                      <td key={opt.id} className="py-3.5 px-4">
                        {cell ? (
                          <div className="space-y-1">
                            <p className="text-sm text-[#0F172A] leading-snug">
                              {cell.assessment}
                            </p>
                            <div className="flex items-center gap-2 text-xs">
                              <span className={`font-medium ${fitInfo.className}`}>
                                {fitInfo.label}
                              </span>
                              <span aria-hidden="true" className="text-[#CBD5E1]">
                                ·
                              </span>
                              <span className="font-mono text-[#64748B] tabular-nums">
                                {cell.score}/5
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[#CBD5E1] bg-[#F8FAFC]">
                <td className="py-3.5 px-4 text-xs font-semibold text-[#0F172A]">
                  Weighted Total
                </td>
                <td className="py-3.5 px-4 text-right text-xs font-mono text-[#64748B] tabular-nums">
                  Max {maxPossibleWeighted}
                </td>
                {optionTotals.map((t) => {
                  const isLeading =
                    t.total === highestTotal &&
                    optionTotals.filter((x) => x.total === highestTotal).length ===
                      1;
                  return (
                    <td key={t.optionId} className="py-3.5 px-4">
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`text-base font-mono font-semibold tabular-nums ${
                            isLeading ? 'text-[#1E40AF]' : 'text-[#0F172A]'
                          }`}
                        >
                          {t.total}
                        </span>
                        <span className="text-xs font-mono text-[#64748B] tabular-nums">
                          / {maxPossibleWeighted} pts
                        </span>
                        {isLeading && (
                          <span className="text-xs font-medium text-[#1E40AF]">
                            · Leading on current weights
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
