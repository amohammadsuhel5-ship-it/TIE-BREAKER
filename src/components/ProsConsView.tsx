import {useState} from 'react';
import {Plus, RotateCcw, X} from 'lucide-react';
import type {ImpactWeight, OptionProsCons} from '../types/decision';

interface ProsConsViewProps {
  prosCons: OptionProsCons[];
  onUpdateWeight: (
    optionId: string,
    kind: 'pros' | 'cons',
    itemId: string,
    weight: ImpactWeight,
  ) => void;
  onToggleDismiss: (optionId: string, kind: 'pros' | 'cons', itemId: string) => void;
  onAddCustomItem: (
    optionId: string,
    kind: 'pros' | 'cons',
    text: string,
    detail: string,
    weight: ImpactWeight,
  ) => void;
}

const WEIGHT_LABELS: Record<ImpactWeight, string> = {
  1: 'Low',
  2: 'Med',
  3: 'High',
};

export function ProsConsView({
  prosCons,
  onUpdateWeight,
  onToggleDismiss,
  onAddCustomItem,
}: ProsConsViewProps) {
  const [addingFor, setAddingFor] = useState<{
    optionId: string;
    kind: 'pros' | 'cons';
  } | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftDetail, setDraftDetail] = useState('');
  const [draftWeight, setDraftWeight] = useState<ImpactWeight>(2);

  const handleOpenAdd = (optionId: string, kind: 'pros' | 'cons') => {
    setAddingFor({optionId, kind});
    setDraftText('');
    setDraftDetail('');
    setDraftWeight(2);
  };

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingFor || !draftText.trim()) return;
    onAddCustomItem(
      addingFor.optionId,
      addingFor.kind,
      draftText.trim(),
      draftDetail.trim() || 'Added personal consideration.',
      draftWeight,
    );
    setAddingFor(null);
    setDraftText('');
    setDraftDetail('');
  };

  const gridColsClass =
    prosCons.length === 2
      ? 'grid-cols-1 lg:grid-cols-2'
      : prosCons.length === 3
        ? 'grid-cols-1 lg:grid-cols-3'
        : 'grid-cols-1 md:grid-cols-2';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">
            Weighted Pros &amp; Cons
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Adjust item weights (1–3) or strike through points that do not apply to recalculate the net balance.
          </p>
        </div>
      </div>

      <div className={`grid ${gridColsClass} gap-6 items-start`}>
        {prosCons.map((option) => {
          const activePros = option.pros.filter((p) => !p.dismissed);
          const activeCons = option.cons.filter((c) => !c.dismissed);
          const proTotal = activePros.reduce((sum, p) => sum + p.weight, 0);
          const conTotal = activeCons.reduce((sum, c) => sum + c.weight, 0);
          const netBalance = proTotal - conTotal;

          return (
            <article
              key={option.optionId}
              className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden"
            >
              <div className="p-5 border-b border-[#E4E7EC]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-[#0F172A]">
                      {option.optionLabel}
                    </h3>
                    {option.summary && (
                      <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                        {option.summary}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-[#64748B]">Weighted Net</div>
                    <div
                      className={`text-base font-mono font-medium tabular-nums ${
                        netBalance > 0
                          ? 'text-[#16A34A]'
                          : netBalance < 0
                            ? 'text-[#DC2626]'
                            : 'text-[#475569]'
                      }`}
                    >
                      {netBalance > 0 ? `+${netBalance}` : netBalance}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-[#64748B] font-mono tabular-nums">
                  <span>{activePros.length} pros ({proTotal} pts)</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeCons.length} cons ({conTotal} pts)</span>
                </div>
              </div>

              <div className="divide-y divide-[#E4E7EC]">
                {/* Pros Section */}
                <div className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-[#15803D]">
                      Pros · Upsides
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenAdd(option.optionId, 'pros')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:text-[#1E3A8A] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add pro
                    </button>
                  </div>

                  {addingFor?.optionId === option.optionId &&
                    addingFor.kind === 'pros' && (
                      <form
                        onSubmit={handleSubmitCustom}
                        className="mb-4 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] space-y-2.5"
                      >
                        <input
                          type="text"
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          placeholder="Pro headline..."
                          className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#1E40AF]"
                          autoFocus
                          required
                        />
                        <input
                          type="text"
                          value={draftDetail}
                          onChange={(e) => setDraftDetail(e.target.value)}
                          placeholder="Brief explanation (optional)"
                          className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#475569] focus:outline-none focus:border-[#1E40AF]"
                        />
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-[#64748B] mr-1">Weight:</span>
                            {([1, 2, 3] as ImpactWeight[]).map((w) => (
                              <button
                                key={w}
                                type="button"
                                onClick={() => setDraftWeight(w)}
                                className={`px-2 py-0.5 rounded font-mono text-xs cursor-pointer ${
                                  draftWeight === w
                                    ? 'bg-[#1E40AF] text-white'
                                    : 'bg-white border border-[#D0D5DD] text-[#475569]'
                                }`}
                              >
                                {w}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAddingFor(null)}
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
                        </div>
                      </form>
                    )}

                  <ul className="space-y-3">
                    {option.pros.map((item) => (
                      <li
                        key={item.id}
                        className={`pb-3 last:pb-0 border-b last:border-b-0 border-[#F1F5F9] transition-opacity ${
                          item.dismissed ? 'opacity-45' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-sm font-medium text-[#0F172A] ${
                                item.dismissed ? 'line-through' : ''
                              }`}
                            >
                              {item.text}
                            </div>
                            <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                              {item.detail}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div
                              role="group"
                              aria-label={`Weight for ${item.text}`}
                              className="inline-flex items-center rounded-md border border-[#E4E7EC] bg-[#F8FAFC] p-0.5"
                            >
                              {([1, 2, 3] as ImpactWeight[]).map((w) => (
                                <button
                                  key={w}
                                  type="button"
                                  disabled={item.dismissed}
                                  onClick={() =>
                                    onUpdateWeight(option.optionId, 'pros', item.id, w)
                                  }
                                  title={`${WEIGHT_LABELS[w]} importance`}
                                  className={`px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded transition-colors cursor-pointer ${
                                    item.weight === w && !item.dismissed
                                      ? 'bg-white text-[#15803D] font-semibold shadow-2xs'
                                      : 'text-[#64748B] hover:text-[#0F172A]'
                                  }`}
                                >
                                  {w}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleDismiss(option.optionId, 'pros', item.id)
                              }
                              aria-label={
                                item.dismissed ? 'Restore point' : 'Strike through point'
                              }
                              title={
                                item.dismissed ? 'Restore point' : 'Strike through point'
                              }
                              className="p-1 text-[#94A3B8] hover:text-[#0F172A] rounded transition-colors cursor-pointer"
                            >
                              {item.dismissed ? (
                                <RotateCcw className="w-3.5 h-3.5" />
                              ) : (
                                <X className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Cons Section */}
                <div className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-[#B91C1C]">
                      Cons · Trade-offs &amp; Risks
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenAdd(option.optionId, 'cons')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:text-[#1E3A8A] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add con
                    </button>
                  </div>

                  {addingFor?.optionId === option.optionId &&
                    addingFor.kind === 'cons' && (
                      <form
                        onSubmit={handleSubmitCustom}
                        className="mb-4 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E4E7EC] space-y-2.5"
                      >
                        <input
                          type="text"
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          placeholder="Con headline..."
                          className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#1E40AF]"
                          autoFocus
                          required
                        />
                        <input
                          type="text"
                          value={draftDetail}
                          onChange={(e) => setDraftDetail(e.target.value)}
                          placeholder="Brief explanation (optional)"
                          className="w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs text-[#475569] focus:outline-none focus:border-[#1E40AF]"
                        />
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-[#64748B] mr-1">Severity:</span>
                            {([1, 2, 3] as ImpactWeight[]).map((w) => (
                              <button
                                key={w}
                                type="button"
                                onClick={() => setDraftWeight(w)}
                                className={`px-2 py-0.5 rounded font-mono text-xs cursor-pointer ${
                                  draftWeight === w
                                    ? 'bg-[#1E40AF] text-white'
                                    : 'bg-white border border-[#D0D5DD] text-[#475569]'
                                }`}
                              >
                                {w}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAddingFor(null)}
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
                        </div>
                      </form>
                    )}

                  <ul className="space-y-3">
                    {option.cons.map((item) => (
                      <li
                        key={item.id}
                        className={`pb-3 last:pb-0 border-b last:border-b-0 border-[#F1F5F9] transition-opacity ${
                          item.dismissed ? 'opacity-45' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-sm font-medium text-[#0F172A] ${
                                item.dismissed ? 'line-through' : ''
                              }`}
                            >
                              {item.text}
                            </div>
                            <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                              {item.detail}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <div
                              role="group"
                              aria-label={`Severity for ${item.text}`}
                              className="inline-flex items-center rounded-md border border-[#E4E7EC] bg-[#F8FAFC] p-0.5"
                            >
                              {([1, 2, 3] as ImpactWeight[]).map((w) => (
                                <button
                                  key={w}
                                  type="button"
                                  disabled={item.dismissed}
                                  onClick={() =>
                                    onUpdateWeight(option.optionId, 'cons', item.id, w)
                                  }
                                  title={`${WEIGHT_LABELS[w]} severity`}
                                  className={`px-1.5 py-0.5 text-[11px] font-mono tabular-nums rounded transition-colors cursor-pointer ${
                                    item.weight === w && !item.dismissed
                                      ? 'bg-white text-[#B91C1C] font-semibold shadow-2xs'
                                      : 'text-[#64748B] hover:text-[#0F172A]'
                                  }`}
                                >
                                  {w}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleDismiss(option.optionId, 'cons', item.id)
                              }
                              aria-label={
                                item.dismissed ? 'Restore point' : 'Strike through point'
                              }
                              title={
                                item.dismissed ? 'Restore point' : 'Strike through point'
                              }
                              className="p-1 text-[#94A3B8] hover:text-[#0F172A] rounded transition-colors cursor-pointer"
                            >
                              {item.dismissed ? (
                                <RotateCcw className="w-3.5 h-3.5" />
                              ) : (
                                <X className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
