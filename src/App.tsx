import {useEffect, useMemo, useState} from 'react';
import {
  Download,
  History,
  PenLine,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {AnalysisSkeleton} from './components/AnalysisSkeleton';
import {ComparisonTableView} from './components/ComparisonTableView';
import {DecisionComposer} from './components/DecisionComposer';
import {ProsConsView} from './components/ProsConsView';
import {SwotView} from './components/SwotView';
import {VerdictPanel} from './components/VerdictPanel';
import {
  exportDecisionToMarkdown,
  type StarterScenario,
} from './data/starterDecisions';
import type {
  AnalysisFramework,
  AnalyzeDecisionResponse,
  ComparisonCriterion,
  DecisionRecord,
  FrameworkResponse,
  ImpactWeight,
} from './types/decision';

const STORAGE_KEY = 'the_tiebreaker_decisions_v1';

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return 'Today';
  }
}

function loadSavedDecisions(): DecisionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DecisionRecord[]) : [];
  } catch {
    return [];
  }
}

async function readApiResponse<T>(response: Response): Promise<T> {
  const rawText = await response.text();
  let parsed: (T & {error?: string}) | null = null;
  try {
    parsed = JSON.parse(rawText) as T & {error?: string};
  } catch {
    // Non-JSON response (e.g. gateway error page)
  }

  if (!response.ok) {
    const fallback = `Request failed (${response.status}). Please try again.`;
    throw new Error(parsed?.error || fallback);
  }

  if (!parsed) {
    throw new Error('Received an unexpected response format from the server.');
  }

  return parsed;
}

export default function App() {
  const [decisions, setDecisions] = useState<DecisionRecord[]>(() =>
    loadSavedDecisions(),
  );
  const [activeDecisionId, setActiveDecisionId] = useState<string | null>(() => {
    const initial = loadSavedDecisions();
    return initial[0]?.id ?? null;
  });
  const [showComposer, setShowComposer] = useState<boolean>(() => {
    const initial = loadSavedDecisions();
    return initial.length === 0;
  });

  // Composer form state
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftOptions, setDraftOptions] = useState<string[]>(['', '']);
  const [draftContext, setDraftContext] = useState('');
  const [preferredFramework, setPreferredFramework] =
    useState<AnalysisFramework>('pros_cons');

  // Async states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [loadingFramework, setLoadingFramework] =
    useState<AnalysisFramework | null>(null);
  const [frameworkError, setFrameworkError] = useState<string | null>(null);
  const [isAddingCriterion, setIsAddingCriterion] = useState(false);
  const [criterionError, setCriterionError] = useState<string | null>(null);
  const [isStressTesting, setIsStressTesting] = useState(false);
  const [stressTestError, setStressTestError] = useState<string | null>(null);

  // Sidebar filter & mobile drawer
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(decisions));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [decisions]);

  const activeDecision = useMemo(
    () => decisions.find((d) => d.id === activeDecisionId) ?? null,
    [decisions, activeDecisionId],
  );

  const filteredDecisions = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return decisions;
    return decisions.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.question.toLowerCase().includes(q) ||
        d.options.some((o) => o.label.toLowerCase().includes(q)),
    );
  }, [decisions, sidebarSearch]);

  const updateDecisionById = (
    decisionId: string,
    updater: (current: DecisionRecord) => DecisionRecord,
  ) => {
    setDecisions((prev) =>
      prev.map((d) =>
        d.id === decisionId
          ? {...updater(d), updatedAt: new Date().toISOString()}
          : d,
      ),
    );
  };

  const updateActiveDecision = (
    updater: (current: DecisionRecord) => DecisionRecord,
  ) => {
    if (!activeDecisionId) return;
    updateDecisionById(activeDecisionId, updater);
  };

  const isFrameworkLoaded = (
    decision: DecisionRecord,
    framework: AnalysisFramework,
  ): boolean => {
    if (framework === 'pros_cons') return Boolean(decision.prosCons);
    if (framework === 'comparison') return Boolean(decision.comparisonCriteria);
    return Boolean(decision.swotByOption);
  };

  const loadFrameworkForDecision = async (
    decision: DecisionRecord,
    framework: AnalysisFramework,
  ) => {
    if (isFrameworkLoaded(decision, framework)) return;

    setLoadingFramework(framework);
    setFrameworkError(null);

    try {
      const response = await fetch('/api/decisions/framework', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question: decision.question,
          options: decision.options,
          context: decision.context,
          framework,
        }),
      });

      const payload = await readApiResponse<FrameworkResponse>(response);

      updateDecisionById(decision.id, (current) => ({
        ...current,
        prosCons: payload.prosCons ?? current.prosCons,
        comparisonCriteria:
          payload.comparisonCriteria ?? current.comparisonCriteria,
        swotByOption: payload.swotByOption ?? current.swotByOption,
      }));
    } catch (err) {
      setFrameworkError(
        err instanceof Error
          ? err.message
          : 'Unable to load this analysis view.',
      );
    } finally {
      setLoadingFramework(null);
    }
  };

  const switchDecisionFramework = (framework: AnalysisFramework) => {
    if (!activeDecision) return;
    setFrameworkError(null);
    updateActiveDecision((d) => ({...d, activeFramework: framework}));
    if (!isFrameworkLoaded(activeDecision, framework)) {
      void loadFrameworkForDecision(activeDecision, framework);
    }
  };

  const runAnalysis = async (params: {
    question: string;
    options: string[];
    context: string;
    framework: AnalysisFramework;
  }) => {
    setIsAnalyzing(true);
    setAnalyzeError(null);
    setFrameworkError(null);
    setCriterionError(null);
    setStressTestError(null);

    try {
      const response = await fetch('/api/decisions/analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question: params.question,
          options: params.options,
          context: params.context,
          framework: params.framework,
        }),
      });

      const payload = await readApiResponse<AnalyzeDecisionResponse>(response);

      const now = new Date().toISOString();
      const record: DecisionRecord = {
        id: `dec-${Date.now()}`,
        title: payload.title,
        question: params.question.trim(),
        context: params.context.trim(),
        options: payload.options,
        activeFramework: params.framework,
        prosCons: payload.prosCons,
        comparisonCriteria: payload.comparisonCriteria,
        swotByOption: payload.swotByOption,
        verdict: payload.verdict,
        followUps: [],
        createdAt: now,
        updatedAt: now,
      };

      setDecisions((prev) => [record, ...prev]);
      setActiveDecisionId(record.id);
      setShowComposer(false);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while analyzing.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitComposer = () => {
    if (draftQuestion.trim().length < 4 || isAnalyzing) return;
    void runAnalysis({
      question: draftQuestion,
      options: draftOptions,
      context: draftContext,
      framework: preferredFramework,
    });
  };

  const handleSelectScenario = (scenario: StarterScenario) => {
    setDraftQuestion(scenario.question);
    setDraftOptions(scenario.options);
    setDraftContext(scenario.context);
    setPreferredFramework(scenario.preferredFramework);
    setAnalyzeError(null);
    void runAnalysis({
      question: scenario.question,
      options: scenario.options,
      context: scenario.context,
      framework: scenario.preferredFramework,
    });
  };

  const handleNewDecision = () => {
    setDraftQuestion('');
    setDraftOptions(['', '']);
    setDraftContext('');
    setAnalyzeError(null);
    setShowComposer(true);
    setMobileDrawerOpen(false);
  };

  const handleEditCurrentPrompt = () => {
    if (!activeDecision) return;
    setDraftQuestion(activeDecision.question);
    setDraftOptions(activeDecision.options.map((o) => o.label));
    setDraftContext(activeDecision.context);
    setPreferredFramework(activeDecision.activeFramework);
    setAnalyzeError(null);
    setShowComposer(true);
  };

  const handleSelectDecision = (id: string) => {
    setActiveDecisionId(id);
    setShowComposer(false);
    setAnalyzeError(null);
    setFrameworkError(null);
    setCriterionError(null);
    setStressTestError(null);
    setMobileDrawerOpen(false);
  };

  const handleDeleteDecision = (id: string) => {
    const remaining = decisions.filter((d) => d.id !== id);
    setDecisions(remaining);
    if (activeDecisionId === id) {
      setActiveDecisionId(remaining[0]?.id ?? null);
      if (remaining.length === 0) {
        setShowComposer(true);
      }
    }
  };

  const handleFrameworkNav = (framework: AnalysisFramework) => {
    if (activeDecision && !showComposer) {
      switchDecisionFramework(framework);
    } else {
      setPreferredFramework(framework);
      setShowComposer(true);
    }
  };

  const handleScrollToVerdict = () => {
    if (activeDecision && !showComposer) {
      const el = document.getElementById('verdict-section');
      el?.scrollIntoView({behavior: 'smooth', block: 'start'});
    } else {
      setShowComposer(true);
    }
  };

  const handleExportMarkdown = () => {
    if (!activeDecision) return;
    const md = exportDecisionToMarkdown(activeDecision);
    const blob = new Blob([md], {type: 'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = activeDecision.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    link.href = url;
    link.download = `${slug || 'tiebreaker-decision'}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  // Interactive handlers for Pros & Cons
  const handleUpdateProConWeight = (
    optionId: string,
    kind: 'pros' | 'cons',
    itemId: string,
    weight: ImpactWeight,
  ) => {
    updateActiveDecision((current) => ({
      ...current,
      prosCons: (current.prosCons ?? []).map((opt) =>
        opt.optionId === optionId
          ? {
              ...opt,
              [kind]: opt[kind].map((item) =>
                item.id === itemId ? {...item, weight} : item,
              ),
            }
          : opt,
      ),
    }));
  };

  const handleToggleDismissProCon = (
    optionId: string,
    kind: 'pros' | 'cons',
    itemId: string,
  ) => {
    updateActiveDecision((current) => ({
      ...current,
      prosCons: (current.prosCons ?? []).map((opt) =>
        opt.optionId === optionId
          ? {
              ...opt,
              [kind]: opt[kind].map((item) =>
                item.id === itemId
                  ? {...item, dismissed: !item.dismissed}
                  : item,
              ),
            }
          : opt,
      ),
    }));
  };

  const handleAddCustomProCon = (
    optionId: string,
    kind: 'pros' | 'cons',
    text: string,
    detail: string,
    weight: ImpactWeight,
  ) => {
    updateActiveDecision((current) => ({
      ...current,
      prosCons: (current.prosCons ?? []).map((opt) =>
        opt.optionId === optionId
          ? {
              ...opt,
              [kind]: [
                {
                  id: `custom-${Date.now()}`,
                  text,
                  detail,
                  weight,
                  isCustom: true,
                },
                ...opt[kind],
              ],
            }
          : opt,
      ),
    }));
  };

  // Interactive handlers for Comparison Table
  const handleUpdateCriterionWeight = (criterionId: string, weight: number) => {
    updateActiveDecision((current) => ({
      ...current,
      comparisonCriteria: (current.comparisonCriteria ?? []).map((c) =>
        c.id === criterionId ? {...c, weight} : c,
      ),
    }));
  };

  const handleRemoveCriterion = (criterionId: string) => {
    updateActiveDecision((current) => ({
      ...current,
      comparisonCriteria: (current.comparisonCriteria ?? []).filter(
        (c) => c.id !== criterionId,
      ),
    }));
  };

  const handleAddCriterion = async (criterionName: string) => {
    if (!activeDecision) return;
    setIsAddingCriterion(true);
    setCriterionError(null);
    try {
      const response = await fetch('/api/decisions/criterion', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question: activeDecision.question,
          options: activeDecision.options,
          context: activeDecision.context,
          criterionName,
        }),
      });
      const payload = await readApiResponse<ComparisonCriterion>(response);
      updateActiveDecision((current) => ({
        ...current,
        comparisonCriteria: [...(current.comparisonCriteria ?? []), payload],
      }));
    } catch (err) {
      setCriterionError(
        err instanceof Error ? err.message : 'Failed to evaluate criterion.',
      );
    } finally {
      setIsAddingCriterion(false);
    }
  };

  // Interactive handlers for SWOT
  const handleAddSwotItem = (
    optionId: string,
    quadrant: 'strengths' | 'weaknesses' | 'opportunities' | 'threats',
    point: string,
    implication: string,
  ) => {
    updateActiveDecision((current) => ({
      ...current,
      swotByOption: (current.swotByOption ?? []).map((opt) =>
        opt.optionId === optionId
          ? {
              ...opt,
              [quadrant]: [
                {
                  id: `swot-custom-${Date.now()}`,
                  point,
                  implication,
                  isCustom: true,
                },
                ...opt[quadrant],
              ],
            }
          : opt,
      ),
    }));
  };

  const handleRemoveSwotItem = (
    optionId: string,
    quadrant: 'strengths' | 'weaknesses' | 'opportunities' | 'threats',
    itemId: string,
  ) => {
    updateActiveDecision((current) => ({
      ...current,
      swotByOption: (current.swotByOption ?? []).map((opt) =>
        opt.optionId === optionId
          ? {
              ...opt,
              [quadrant]: opt[quadrant].filter((item) => item.id !== itemId),
            }
          : opt,
      ),
    }));
  };

  // Stress-test follow-up
  const handleRunStressTest = async (followUpQuestion: string) => {
    if (!activeDecision) return;
    setIsStressTesting(true);
    setStressTestError(null);
    try {
      const response = await fetch('/api/decisions/stress-test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question: activeDecision.question,
          options: activeDecision.options,
          context: activeDecision.context,
          coreTradeoff: activeDecision.verdict.coreTradeoff,
          followUpQuestion,
        }),
      });
      const payload = await readApiResponse<{answer: string}>(response);
      const answerText = payload.answer;
      updateActiveDecision((current) => ({
        ...current,
        followUps: [
          {
            id: `fu-${Date.now()}`,
            question: followUpQuestion,
            answer: answerText,
            createdAt: new Date().toISOString(),
          },
          ...current.followUps,
        ],
      }));
    } catch (err) {
      setStressTestError(
        err instanceof Error ? err.message : 'Failed to run stress test.',
      );
    } finally {
      setIsStressTesting(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[#E4E7EC]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-semibold text-[#475569]">
            Saved Decisions
          </h2>
          <span className="text-xs font-mono text-[#64748B] tabular-nums">
            {decisions.length}
          </span>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            placeholder="Filter decisions..."
            aria-label="Filter saved decisions"
            className="w-full rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] pl-8 pr-3 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#1E40AF]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {filteredDecisions.length === 0 ? (
          <div className="px-2 py-8 text-center">
            <p className="text-xs text-[#64748B] leading-relaxed">
              {decisions.length === 0
                ? 'Your analyzed decisions will be saved here for easy comparison.'
                : 'No saved decisions match your filter.'}
            </p>
          </div>
        ) : (
          filteredDecisions.map((item) => {
            const isActive = item.id === activeDecisionId && !showComposer;
            return (
              <div
                key={item.id}
                className={`group relative rounded-lg transition-colors ${
                  isActive
                    ? 'bg-[#EEF2FF] text-[#0F172A]'
                    : 'hover:bg-[#F8FAFC] text-[#334155]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectDecision(item.id)}
                  className="w-full text-left px-3 py-2.5 pr-8 cursor-pointer"
                >
                  <div
                    className={`text-sm font-medium truncate ${
                      isActive ? 'text-[#1E40AF]' : 'text-[#0F172A]'
                    }`}
                  >
                    {item.title}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[#64748B]">
                    <span className="font-mono tabular-nums">
                      {item.options.length} options
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(item.updatedAt)}</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteDecision(item.id);
                  }}
                  aria-label={`Delete ${item.title}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 text-[#94A3B8] hover:text-[#DC2626] rounded absolute right-1.5 top-2 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const renderActiveFramework = (decision: DecisionRecord) => {
    const fw = decision.activeFramework;
    const isLoadingThis = loadingFramework === fw;

    if (isLoadingThis) {
      return (
        <div
          aria-busy="true"
          className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4 animate-pulse"
        >
          <div className="h-5 w-48 bg-[#E2E8F0] rounded" />
          <div className="h-3.5 w-80 bg-[#F1F5F9] rounded" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-24 bg-[#F8FAFC] border border-[#E4E7EC] rounded-lg" />
            ))}
          </div>
        </div>
      );
    }

    if (!isFrameworkLoaded(decision, fw)) {
      return (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 text-center space-y-3">
          {frameworkError ? (
            <p className="text-sm text-[#B91C1C]">{frameworkError}</p>
          ) : (
            <p className="text-sm text-[#475569]">
              This lens has not been generated for this decision yet.
            </p>
          )}
          <button
            type="button"
            onClick={() => void loadFrameworkForDecision(decision, fw)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E40AF] hover:bg-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Generate This View</span>
          </button>
        </div>
      );
    }

    if (fw === 'pros_cons' && decision.prosCons) {
      return (
        <ProsConsView
          key={decision.id}
          prosCons={decision.prosCons}
          onUpdateWeight={handleUpdateProConWeight}
          onToggleDismiss={handleToggleDismissProCon}
          onAddCustomItem={handleAddCustomProCon}
        />
      );
    }

    if (fw === 'comparison' && decision.comparisonCriteria) {
      return (
        <ComparisonTableView
          key={decision.id}
          options={decision.options}
          criteria={decision.comparisonCriteria}
          isAddingCriterion={isAddingCriterion}
          criterionError={criterionError}
          onUpdateWeight={handleUpdateCriterionWeight}
          onRemoveCriterion={handleRemoveCriterion}
          onAddCriterion={handleAddCriterion}
        />
      );
    }

    if (fw === 'swot' && decision.swotByOption) {
      return (
        <SwotView
          key={decision.id}
          swotByOption={decision.swotByOption}
          onAddSwotItem={handleAddSwotItem}
          onRemoveSwotItem={handleRemoveSwotItem}
        />
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0F172A]">
      {/* Top Bar Contract: Zone 1 (Wordmark) — Zone 2 (4 single-line links) — Zone 3 (1 primary CTA) */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E4E7EC]">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (activeDecision) {
                setShowComposer(false);
              } else {
                setShowComposer(true);
              }
            }}
            className="text-lg font-display font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            The Tiebreaker
          </a>

          <nav
            aria-label="Analysis frameworks"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]"
          >
            <button
              type="button"
              onClick={() => handleFrameworkNav('pros_cons')}
              className={`hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeDecision?.activeFramework === 'pros_cons' && !showComposer
                  ? 'text-[#0F172A] underline'
                  : ''
              }`}
            >
              Pros &amp; Cons
            </button>
            <button
              type="button"
              onClick={() => handleFrameworkNav('comparison')}
              className={`hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeDecision?.activeFramework === 'comparison' && !showComposer
                  ? 'text-[#0F172A] underline'
                  : ''
              }`}
            >
              Comparison Table
            </button>
            <button
              type="button"
              onClick={() => handleFrameworkNav('swot')}
              className={`hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeDecision?.activeFramework === 'swot' && !showComposer
                  ? 'text-[#0F172A] underline'
                  : ''
              }`}
            >
              SWOT Analysis
            </button>
            <button
              type="button"
              onClick={handleScrollToVerdict}
              className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Verdict
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleNewDecision}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1E40AF] hover:bg-[#1E3A8A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Decision
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Saved Decisions toggle strip */}
      <div className="lg:hidden bg-white border-b border-[#E4E7EC] px-4 py-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <History className="w-3.5 h-3.5" />
          <span>Saved Decisions ({decisions.length})</span>
        </button>
        {activeDecision && !showComposer && (
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        )}
      </div>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-r border-[#E4E7EC] flex flex-col z-10">
            <div className="px-4 py-3 border-b border-[#E4E7EC] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#0F172A]">
                Decision History
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close history drawer"
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Workspace Body: Sidebar + Main Analytical Viewport */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        <aside className="hidden lg:block w-[272px] shrink-0 border-r border-[#E4E7EC] bg-white">
          <div className="sticky top-16 h-[calc(100vh-4rem)]">
            {sidebarContent}
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-8">
          <div className="max-w-5xl mx-auto space-y-8">
            {isAnalyzing ? (
              <AnalysisSkeleton />
            ) : showComposer || !activeDecision ? (
              <DecisionComposer
                question={draftQuestion}
                options={draftOptions}
                context={draftContext}
                preferredFramework={preferredFramework}
                isAnalyzing={isAnalyzing}
                errorMessage={analyzeError}
                hasActiveDecision={Boolean(activeDecision)}
                onQuestionChange={setDraftQuestion}
                onOptionsChange={setDraftOptions}
                onContextChange={setDraftContext}
                onPreferredFrameworkChange={setPreferredFramework}
                onSelectScenario={handleSelectScenario}
                onSubmit={handleSubmitComposer}
                onCancelEdit={() => setShowComposer(false)}
              />
            ) : (
              <>
                {/* Active Decision Summary Header */}
                <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                        <span className="font-mono tabular-nums">
                          {activeDecision.options.length} options
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Updated {formatShortDate(activeDecision.updatedAt)}
                        </span>
                      </div>
                      <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#0F172A] text-balance">
                        {activeDecision.title}
                      </h1>
                      <p className="text-sm text-[#334155] leading-relaxed max-w-3xl">
                        {activeDecision.question}
                      </p>
                      {activeDecision.context && (
                        <p className="text-xs text-[#64748B] leading-relaxed max-w-3xl">
                          Priorities: {activeDecision.context}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleEditCurrentPrompt}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <PenLine className="w-3.5 h-3.5" />
                        <span>Edit Prompt</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportMarkdown}
                        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Markdown</span>
                      </button>
                    </div>
                  </div>

                  {/* Workspace Framework Switcher */}
                  <div className="pt-4 border-t border-[#E4E7EC] flex flex-wrap items-center justify-between gap-4">
                    <div
                      role="tablist"
                      aria-label="Decision analysis lens"
                      className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-lg border border-[#E4E7EC]"
                    >
                      {(
                        [
                          {id: 'pros_cons', label: 'Pros & Cons'},
                          {id: 'comparison', label: 'Comparison Table'},
                          {id: 'swot', label: 'SWOT Analysis'},
                        ] as const
                      ).map((tab) => {
                        const active =
                          activeDecision.activeFramework === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => switchDecisionFramework(tab.id)}
                            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-white text-[#0F172A] shadow-2xs'
                                : 'text-[#475569] hover:text-[#0F172A]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-xs text-[#64748B]">
                      Options:{' '}
                      <span className="text-[#0F172A] font-medium">
                        {activeDecision.options.map((o) => o.label).join(' · ')}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Active Analysis Framework */}
                {renderActiveFramework(activeDecision)}

                {/* Tiebreaker Verdict & Stress Test */}
                <VerdictPanel
                  key={activeDecision.id}
                  verdict={activeDecision.verdict}
                  followUps={activeDecision.followUps}
                  isStressTesting={isStressTesting}
                  stressTestError={stressTestError}
                  onRunStressTest={handleRunStressTest}
                />
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
