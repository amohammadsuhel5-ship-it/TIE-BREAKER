export type AnalysisFramework = 'pros_cons' | 'comparison' | 'swot';

export type ImpactWeight = 1 | 2 | 3;

export type FitRating = 'strong' | 'balanced' | 'tradeoff';

export interface DecisionOption {
  id: string;
  label: string;
}

export interface ProConItem {
  id: string;
  text: string;
  detail: string;
  weight: ImpactWeight;
  dismissed?: boolean;
  isCustom?: boolean;
}

export interface OptionProsCons {
  optionId: string;
  optionLabel: string;
  summary: string;
  pros: ProConItem[];
  cons: ProConItem[];
}

export interface ComparisonCell {
  optionId: string;
  assessment: string;
  fit: FitRating;
  score: number;
}

export interface ComparisonCriterion {
  id: string;
  name: string;
  description: string;
  weight: number;
  cells: ComparisonCell[];
  isCustom?: boolean;
}

export interface SwotItem {
  id: string;
  point: string;
  implication: string;
  isCustom?: boolean;
}

export interface OptionSwot {
  optionId: string;
  optionLabel: string;
  strengths: SwotItem[];
  weaknesses: SwotItem[];
  opportunities: SwotItem[];
  threats: SwotItem[];
}

export interface TiebreakerVerdict {
  coreTradeoff: string;
  decidingQuestion: string;
  recommendedValidation: string;
  leaningOptionLabel: string;
  leaningRationale: string;
}

export interface FollowUpNote {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}

export interface DecisionRecord {
  id: string;
  title: string;
  question: string;
  context: string;
  options: DecisionOption[];
  activeFramework: AnalysisFramework;
  prosCons: OptionProsCons[] | null;
  comparisonCriteria: ComparisonCriterion[] | null;
  swotByOption: OptionSwot[] | null;
  verdict: TiebreakerVerdict;
  followUps: FollowUpNote[];
  createdAt: string;
  updatedAt: string;
}

export interface AnalyzeDecisionResponse {
  title: string;
  options: DecisionOption[];
  prosCons: OptionProsCons[] | null;
  comparisonCriteria: ComparisonCriterion[] | null;
  swotByOption: OptionSwot[] | null;
  verdict: TiebreakerVerdict;
}

export interface FrameworkResponse {
  framework: AnalysisFramework;
  prosCons?: OptionProsCons[];
  comparisonCriteria?: ComparisonCriterion[];
  swotByOption?: OptionSwot[];
}
