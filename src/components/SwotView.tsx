import {useState} from 'react';
import {Plus, X} from 'lucide-react';
import type {OptionSwot, SwotItem} from '../types/decision';

type SwotQuadrantKey = 'strengths' | 'weaknesses' | 'opportunities' | 'threats';

interface SwotViewProps {
  swotByOption: OptionSwot[];
  onAddSwotItem: (
    optionId: string,
    quadrant: SwotQuadrantKey,
    point: string,
    implication: string,
  ) => void;
  onRemoveSwotItem: (
    optionId: string,
    quadrant: SwotQuadrantKey,
    itemId: string,
  ) => void;
}

const QUADRANTS: {
  key: SwotQuadrantKey;
  title: string;
  axis: string;
  labelClass: string;
}[] = [
  {
    key: 'strengths',
    title: 'Strengths',
    axis: 'Internal · Positive',
    labelClass: 'text-[#15803D]',
  },
  {
    key: 'weaknesses',
    title: 'Weaknesses',
    axis: 'Internal · Negative',
    labelClass: 'text-[#B45309]',
  },
  {
    key: 'opportunities',
    title: 'Opportunities',
    axis: 'External · Positive',
    labelClass: 'text-[#1E40AF]',
  },
  {
    key: 'threats',
    title: 'Threats',
    axis: 'External · Negative',
    labelClass: 'text-[#B91C1C]',
  },
];

export function SwotView({
  swotByOption,
  onAddSwotItem,
  onRemoveSwotItem,
}: SwotViewProps) {
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    swotByOption[0]?.optionId ?? '',
  );
  const [addingQuadrant, setAddingQuadrant] = useState<SwotQuadrantKey | null>(null);
  const [draftPoint, setDraftPoint] = useState('');
  const [draftImplication, setDraftImplication] = useState('');

  const currentSwot =
    swotByOption.find((s) => s.optionId === selectedOptionId) ?? swotByOption[0];

  if (!currentSwot) {
    return null;
  }

  const handleOpenAdd = (quadrant: SwotQuadrantKey) => {
    setAddingQuadrant(quadrant);
    setDraftPoint('');
    setDraftImplication('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingQuadrant || !draftPoint.trim()) return;
    onAddSwotItem(
      currentSwot.optionId,
      addingQuadrant,
      draftPoint.trim(),
      draftImplication.trim() || 'Custom consideration added.',
    );
    setAddingQuadrant(null);
    setDraftPoint('');
    setDraftImplication('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">
            SWOT Strategic Grid
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Inspect internal advantages and vulnerabilities alongside external tailwinds and risks for each path.
          </p>
        </div>

        {swotByOption.length > 1 && (
          <div
            role="tablist"
            aria-label="Select option for SWOT analysis"
            className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-lg border border-[#E4E7EC] overflow-x-auto max-w-full"
          >
            {swotByOption.map((opt) => {
              const active = opt.optionId === currentSwot.optionId;
              return (
                <button
                  key={opt.optionId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedOptionId(opt.optionId);
                    setAddingQuadrant(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[200px] truncate ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-2xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.optionLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] bg-[#F8FAFC] flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            {currentSwot.optionLabel}
          </h3>
          <span className="text-xs text-[#64748B] font-mono tabular-nums">
            {currentSwot.strengths.length +
              currentSwot.weaknesses.length +
              currentSwot.opportunities.length +
              currentSwot.threats.length}{' '}
            factors mapped
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {QUADRANTS.map((quadrant, idx) => {
            const items: SwotItem[] = currentSwot[quadrant.key];
            const borderClasses = [
              'border-b border-[#E4E7EC] md:border-r',
              'border-b border-[#E4E7EC]',
              'border-b md:border-b-0 border-[#E4E7EC] md:border-r',
              '',
            ][idx];

            return (
              <div key={quadrant.key} className={`p-6 ${borderClasses}`}>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <div className={`text-sm font-semibold ${quadrant.labelClass}`}>
                      {quadrant.title}
                    </div>
                    <div className="text-xs text-[#64748B]">{quadrant.axis}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenAdd(quadrant.key)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:text-[#1E3A8A] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add point
                  </button>
                </div>

                {addingQuadrant === quadrant.key && (
                  <form
                    onSubmit={handleSubmit}
                    className="mb-4 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] space-y-2.5"
                  >
                    <input
                      type="text"
                      value={draftPoint}
                      onChange={(e) => setDraftPoint(e.target.value)}
                      placeholder={`${quadrant.title.slice(0, -1)} headline...`}
                      className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#1E40AF]"
                      autoFocus
                      required
                    />
                    <input
                      type="text"
                      value={draftImplication}
                      onChange={(e) => setDraftImplication(e.target.value)}
                      placeholder="Why this matters (optional)"
                      className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#475569] focus:outline-none focus:border-[#1E40AF]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingQuadrant(null)}
                        className="px-2.5 py-1 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 text-xs font-medium text-white bg-[#1E40AF] rounded-md hover:bg-[#1E3A8A] cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}

                <ul className="space-y-3.5">
                  {items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-2 pb-3 last:pb-0 border-b last:border-b-0 border-[#F1F5F9]"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0F172A]">
                          {item.point}
                        </div>
                        <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                          {item.implication}
                        </p>
                      </div>
                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveSwotItem(
                              currentSwot.optionId,
                              quadrant.key,
                              item.id,
                            )
                          }
                          aria-label="Remove custom point"
                          className="p-1 text-[#94A3B8] hover:text-[#DC2626] rounded cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
