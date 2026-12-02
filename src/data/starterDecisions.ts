import type {AnalysisFramework, DecisionRecord} from '../types/decision';

export interface StarterScenario {
  id: string;
  label: string;
  question: string;
  options: string[];
  context: string;
  preferredFramework: AnalysisFramework;
}

export const STARTER_SCENARIOS: StarterScenario[] = [
  {
    id: 'career-move',
    label: 'Startup offer vs. BigCo role',
    question:
      'Should I leave my stable senior engineering job for an early-stage Series A startup offer?',
    options: ['Join the Series A startup', 'Stay in my current corporate role'],
    context:
      'I have 18 months of personal savings, value high learning velocity and ownership, but also want predictable time for family.',
    preferredFramework: 'pros_cons',
  },
  {
    id: 'housing-choice',
    label: 'Buy vs. continue renting',
    question:
      'Should we buy a 3-bedroom townhome now or renew our apartment lease for two more years?',
    options: [
      'Buy the 3-bedroom townhome now',
      'Renew lease and invest the down payment',
    ],
    context:
      'We plan to stay in the city for at least 5 years. Mortgage payments would be 25% higher than current rent, and HOA fees are $320/month.',
    preferredFramework: 'comparison',
  },
  {
    id: 'product-launch',
    label: 'Bootstrap vs. raise pre-seed',
    question:
      'Should we bootstrap our B2B workflow software or raise a $750k pre-seed round?',
    options: [
      'Bootstrap profitably on savings and revenue',
      'Raise a $750k pre-seed round',
      'Join a venture studio accelerator',
    ],
    context:
      'We have two paying pilot customers and $4,500 MRR. Main bottleneck is engineering bandwidth to ship enterprise integrations.',
    preferredFramework: 'swot',
  },
];

export function exportDecisionToMarkdown(decision: DecisionRecord): string {
  const lines: string[] = [];
  lines.push(`# ${decision.title}`);
  lines.push('');
  lines.push(`**Decision Question:** ${decision.question}`);
  if (decision.context.trim()) {
    lines.push(`**Priorities & Constraints:** ${decision.context}`);
  }
  lines.push(
    `**Options:** ${decision.options.map((o) => o.label).join(' · ')}`,
  );
  lines.push('');

  lines.push('## Tiebreaker Verdict');
  lines.push(`- **Current Edge:** ${decision.verdict.leaningOptionLabel}`);
  lines.push(`- **Core Trade-off:** ${decision.verdict.coreTradeoff}`);
  lines.push(`- **Deciding Question:** ${decision.verdict.decidingQuestion}`);
  lines.push(`- **Next Validation Step:** ${decision.verdict.recommendedValidation}`);
  lines.push('');

  if (decision.prosCons && decision.prosCons.length > 0) {
    lines.push('## Pros & Cons');
    for (const opt of decision.prosCons) {
      lines.push(`### ${opt.optionLabel}`);
      if (opt.summary) {
        lines.push(opt.summary);
      }
      lines.push('**Pros:**');
      for (const pro of opt.pros.filter((p) => !p.dismissed)) {
        lines.push(`- [Weight ${pro.weight}/3] **${pro.text}** — ${pro.detail}`);
      }
      lines.push('**Cons:**');
      for (const con of opt.cons.filter((c) => !c.dismissed)) {
        lines.push(`- [Weight ${con.weight}/3] **${con.text}** — ${con.detail}`);
      }
      lines.push('');
    }
  }

  if (decision.comparisonCriteria && decision.comparisonCriteria.length > 0) {
    lines.push('## Comparison Table');
    const header = `| Criterion | Weight | ${decision.options.map((o) => o.label).join(' | ')} |`;
    const divider = `| --- | :---: | ${decision.options.map(() => '---').join(' | ')} |`;
    lines.push(header);
    lines.push(divider);
    for (const crit of decision.comparisonCriteria) {
      const cells = decision.options.map((opt) => {
        const cell = crit.cells.find((c) => c.optionId === opt.id);
        return cell ? `${cell.assessment} (${cell.score}/5, ${cell.fit})` : '—';
      });
      lines.push(`| ${crit.name} | ${crit.weight}x | ${cells.join(' | ')} |`);
    }
    lines.push('');
  }

  if (decision.swotByOption && decision.swotByOption.length > 0) {
    lines.push('## SWOT Analysis');
    for (const swot of decision.swotByOption) {
      lines.push(`### ${swot.optionLabel}`);
      lines.push('**Strengths**');
      for (const s of swot.strengths) {
        lines.push(`- **${s.point}:** ${s.implication}`);
      }
      lines.push('**Weaknesses**');
      for (const w of swot.weaknesses) {
        lines.push(`- **${w.point}:** ${w.implication}`);
      }
      lines.push('**Opportunities**');
      for (const o of swot.opportunities) {
        lines.push(`- **${o.point}:** ${o.implication}`);
      }
      lines.push('**Threats**');
      for (const t of swot.threats) {
        lines.push(`- **${t.point}:** ${t.implication}`);
      }
      lines.push('');
    }
  }

  if (decision.followUps.length > 0) {
    lines.push('## Stress-Test Notes');
    for (const note of decision.followUps) {
      lines.push(`- **Q:** ${note.question}`);
      lines.push(`  **A:** ${note.answer}`);
    }
  }

  return lines.join('\n');
}
