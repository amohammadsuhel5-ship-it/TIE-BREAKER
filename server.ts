import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import type {
  AnalysisFramework,
  AnalyzeDecisionResponse,
  ComparisonCriterion,
  DecisionOption,
  FitRating,
  FrameworkResponse,
  ImpactWeight,
  OptionProsCons,
  OptionSwot,
} from './src/types/decision.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'No Gemini API key is configured. Please set GEMINI_API_KEY in Settings > Secrets.',
    );
    (err as Error & {statusCode?: number}).statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as {error?: {message?: string}; message?: string};
    if (parsed?.error?.message) return parsed.error.message;
    if (parsed?.message) return parsed.message;
  } catch {
    // Not JSON; return raw string
  }
  return raw;
}

function isCapacityOrTransientError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('503') ||
    message.includes('UNAVAILABLE') ||
    message.includes('500') ||
    message.includes('INTERNAL') ||
    message.includes('ETIMEDOUT') ||
    message.includes('ECONNRESET') ||
    message.includes('high demand')
  );
}

async function generateWithResilience<T>(
  runner: (model: string) => Promise<T>,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await runner(PRIMARY_MODEL);
    } catch (err) {
      lastError = err;
      if (!isCapacityOrTransientError(err)) {
        throw err;
      }
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
    }
  }

  // Fallback to Gemini Flash Lite if primary model is temporarily unavailable
  if (isCapacityOrTransientError(lastError)) {
    return await runner(FALLBACK_MODEL);
  }

  throw lastError;
}

function formatGeminiError(err: unknown): {status: number; message: string} {
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const statusCode = (err as {statusCode?: number}).statusCode;
    if (typeof statusCode === 'number') {
      return {
        status: statusCode,
        message: err instanceof Error ? err.message : 'Request could not be completed.',
      };
    }
  }

  const rawMessage = err instanceof Error ? err.message : String(err);
  const readable = extractReadableMessage(rawMessage);

  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message:
        'Gemini API access was rejected. Please verify your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached for the Gemini API. Please wait a moment and try again, or check your key quota in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message:
        'The AI service is temporarily experiencing high demand. Please try again in a few seconds.',
    };
  }
  if (rawMessage.includes('NOT_FOUND') || rawMessage.includes('404')) {
    return {
      status: 502,
      message: 'The selected Gemini model could not be reached. Please try again.',
    };
  }

  return {
    status: 500,
    message: readable || 'Failed to analyze decision with Gemini.',
  };
}

function clampWeight(value: unknown): ImpactWeight {
  const num = Number(value);
  if (num >= 3) return 3;
  if (num <= 1) return 1;
  return 2;
}

function clampScore(value: unknown): number {
  const num = Number(value);
  if (Number.isNaN(num)) return 3;
  return Math.max(1, Math.min(5, Math.round(num)));
}

function normalizeFit(value: unknown): FitRating {
  if (value === 'strong' || value === 'balanced' || value === 'tradeoff') {
    return value;
  }
  return 'balanced';
}

function normalizeFramework(value: unknown): AnalysisFramework {
  if (value === 'pros_cons' || value === 'comparison' || value === 'swot') {
    return value;
  }
  return 'pros_cons';
}

const prosConsPropertySchema = {
  type: Type.ARRAY,
  description: 'Structured pros and cons for every option listed in options.',
  items: {
    type: Type.OBJECT,
    properties: {
      optionId: {type: Type.STRING},
      optionLabel: {type: Type.STRING},
      summary: {
        type: Type.STRING,
        description: 'One crisp sentence characterizing this path.',
      },
      pros: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            text: {type: Type.STRING, description: 'Short headline for the pro.'},
            detail: {type: Type.STRING, description: 'Concrete 1-sentence nuance.'},
            weight: {type: Type.INTEGER, description: '1 (low) to 3 (crucial).'},
          },
          required: ['id', 'text', 'detail', 'weight'],
        },
      },
      cons: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            text: {type: Type.STRING, description: 'Short headline for the con.'},
            detail: {type: Type.STRING, description: 'Concrete 1-sentence risk.'},
            weight: {type: Type.INTEGER, description: '1 (minor) to 3 (major).'},
          },
          required: ['id', 'text', 'detail', 'weight'],
        },
      },
    },
    required: ['optionId', 'optionLabel', 'summary', 'pros', 'cons'],
  },
};

const comparisonPropertySchema = {
  type: Type.ARRAY,
  description: '5 to 6 tailored evaluation criteria for the side-by-side comparison table.',
  items: {
    type: Type.OBJECT,
    properties: {
      id: {type: Type.STRING},
      name: {type: Type.STRING},
      description: {type: Type.STRING},
      weight: {type: Type.INTEGER, description: 'Importance from 1 to 5.'},
      cells: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            optionId: {type: Type.STRING},
            assessment: {type: Type.STRING, description: 'Concise 6-14 word comparison.'},
            fit: {type: Type.STRING, description: 'One of: strong, balanced, tradeoff'},
            score: {type: Type.INTEGER, description: 'Relative strength 1 to 5.'},
          },
          required: ['optionId', 'assessment', 'fit', 'score'],
        },
      },
    },
    required: ['id', 'name', 'description', 'weight', 'cells'],
  },
};

const swotPropertySchema = {
  type: Type.ARRAY,
  description: 'SWOT analysis for each option.',
  items: {
    type: Type.OBJECT,
    properties: {
      optionId: {type: Type.STRING},
      optionLabel: {type: Type.STRING},
      strengths: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            point: {type: Type.STRING},
            implication: {type: Type.STRING},
          },
          required: ['id', 'point', 'implication'],
        },
      },
      weaknesses: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            point: {type: Type.STRING},
            implication: {type: Type.STRING},
          },
          required: ['id', 'point', 'implication'],
        },
      },
      opportunities: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            point: {type: Type.STRING},
            implication: {type: Type.STRING},
          },
          required: ['id', 'point', 'implication'],
        },
      },
      threats: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            point: {type: Type.STRING},
            implication: {type: Type.STRING},
          },
          required: ['id', 'point', 'implication'],
        },
      },
    },
    required: [
      'optionId',
      'optionLabel',
      'strengths',
      'weaknesses',
      'opportunities',
      'threats',
    ],
  },
};

function buildAnalyzeSchema(framework: AnalysisFramework) {
  const frameworkKey =
    framework === 'pros_cons'
      ? 'prosCons'
      : framework === 'comparison'
        ? 'comparisonCriteria'
        : 'swotByOption';

  const frameworkProp =
    framework === 'pros_cons'
      ? prosConsPropertySchema
      : framework === 'comparison'
        ? comparisonPropertySchema
        : swotPropertySchema;

  return {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: 'Concise 3 to 7 word title summarizing the decision.',
      },
      options: {
        type: Type.ARRAY,
        description: 'The 2 to 4 distinct options being compared.',
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            label: {type: Type.STRING},
          },
          required: ['id', 'label'],
        },
      },
      [frameworkKey]: frameworkProp,
      verdict: {
        type: Type.OBJECT,
        properties: {
          coreTradeoff: {type: Type.STRING},
          decidingQuestion: {type: Type.STRING},
          recommendedValidation: {type: Type.STRING},
          leaningOptionLabel: {type: Type.STRING},
          leaningRationale: {type: Type.STRING},
        },
        required: [
          'coreTradeoff',
          'decidingQuestion',
          'recommendedValidation',
          'leaningOptionLabel',
          'leaningRationale',
        ],
      },
    },
    required: ['title', 'options', frameworkKey, 'verdict'],
  };
}

const singleCriterionSchema = {
  type: Type.OBJECT,
  properties: {
    id: {type: Type.STRING},
    name: {type: Type.STRING},
    description: {type: Type.STRING},
    weight: {type: Type.INTEGER},
    cells: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          optionId: {type: Type.STRING},
          assessment: {type: Type.STRING},
          fit: {type: Type.STRING},
          score: {type: Type.INTEGER},
        },
        required: ['optionId', 'assessment', 'fit', 'score'],
      },
    },
  },
  required: ['id', 'name', 'description', 'weight', 'cells'],
};

function sanitizeOptions(rawOptions: DecisionOption[] | undefined): DecisionOption[] {
  return (rawOptions ?? []).slice(0, 4).map((opt, idx) => ({
    id: opt.id || `opt-${idx + 1}`,
    label: (opt.label || `Option ${idx + 1}`).trim(),
  }));
}

function sanitizeProsCons(
  options: DecisionOption[],
  rawProsCons: OptionProsCons[] | undefined,
): OptionProsCons[] {
  return options.map((opt, idx) => {
    const match =
      rawProsCons?.find((p) => p.optionId === opt.id) ?? rawProsCons?.[idx];
    return {
      optionId: opt.id,
      optionLabel: opt.label,
      summary: match?.summary || '',
      pros: (match?.pros ?? []).map((item, i) => ({
        id: item.id || `${opt.id}-pro-${i + 1}`,
        text: item.text,
        detail: item.detail,
        weight: clampWeight(item.weight),
        dismissed: false,
      })),
      cons: (match?.cons ?? []).map((item, i) => ({
        id: item.id || `${opt.id}-con-${i + 1}`,
        text: item.text,
        detail: item.detail,
        weight: clampWeight(item.weight),
        dismissed: false,
      })),
    };
  });
}

function sanitizeComparison(
  options: DecisionOption[],
  rawCriteria: ComparisonCriterion[] | undefined,
): ComparisonCriterion[] {
  const optionIds = new Set(options.map((o) => o.id));
  return (rawCriteria ?? []).map((crit, cIdx) => {
    const cells = options.map((opt, oIdx) => {
      const cellMatch =
        crit.cells?.find((c) => c.optionId === opt.id) ??
        crit.cells?.find((c) => !optionIds.has(c.optionId) && crit.cells?.[oIdx] === c) ??
        crit.cells?.[oIdx];
      return {
        optionId: opt.id,
        assessment: cellMatch?.assessment || 'Requires further evaluation',
        fit: normalizeFit(cellMatch?.fit),
        score: clampScore(cellMatch?.score),
      };
    });
    return {
      id: crit.id || `crit-${cIdx + 1}`,
      name: crit.name,
      description: crit.description || '',
      weight: clampScore(crit.weight),
      cells,
    };
  });
}

function sanitizeSwot(
  options: DecisionOption[],
  rawSwot: OptionSwot[] | undefined,
): OptionSwot[] {
  return options.map((opt, idx) => {
    const match = rawSwot?.find((s) => s.optionId === opt.id) ?? rawSwot?.[idx];
    const normalizeList = (
      items: {id?: string; point: string; implication: string}[] | undefined,
      prefix: string,
    ) =>
      (items ?? []).map((item, i) => ({
        id: item.id || `${opt.id}-${prefix}-${i + 1}`,
        point: item.point,
        implication: item.implication,
      }));

    return {
      optionId: opt.id,
      optionLabel: opt.label,
      strengths: normalizeList(match?.strengths, 's'),
      weaknesses: normalizeList(match?.weaknesses, 'w'),
      opportunities: normalizeList(match?.opportunities, 'o'),
      threats: normalizeList(match?.threats, 't'),
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.post('/api/decisions/analyze', async (req: Request, res: Response) => {
    try {
      const {question, options, context, framework} = req.body as {
        question?: unknown;
        options?: unknown;
        context?: unknown;
        framework?: unknown;
      };

      if (typeof question !== 'string' || question.trim().length < 4) {
        res.status(400).json({
          error: 'Please enter a decision question with at least a few words.',
        });
        return;
      }

      const activeFramework = normalizeFramework(framework);
      const cleanQuestion = question.trim().slice(0, 1200);
      const cleanContext =
        typeof context === 'string' ? context.trim().slice(0, 1500) : '';
      const cleanOptions = Array.isArray(options)
        ? options
            .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
            .map((o) => o.trim().slice(0, 140))
            .slice(0, 4)
        : [];

      const ai = getAiClient();

      const frameworkInstruction =
        activeFramework === 'pros_cons'
          ? 'Generate 4 sharp pros and 4 sharp cons per option with concrete 1-sentence details.'
          : activeFramework === 'comparison'
            ? 'Generate 5 to 6 tailored comparison criteria with concise assessments, fit ratings, and 1-5 scores for every option.'
            : 'Generate a 2x2 SWOT analysis (3 items each for strengths, weaknesses, opportunities, threats) for every option.';

      const prompt = [
        `Decision to analyze: "${cleanQuestion}"`,
        cleanOptions.length >= 2
          ? `Options (use these exact labels with optionIds opt-1, opt-2, etc.): ${cleanOptions
              .map((o, i) => `opt-${i + 1}: "${o}"`)
              .join('; ')}`
          : cleanOptions.length === 1
            ? `User provided one option ("${cleanOptions[0]}"). Infer a natural second alternative (e.g., status quo / alternative path) so there are 2 clear options.`
            : `No explicit options were listed. Infer 2 to 3 distinct, realistic options directly from the question.`,
        cleanContext
          ? `User priorities and constraints: "${cleanContext}"`
          : 'No extra constraints were provided; focus on key financial, time, effort, and risk trade-offs.',
        frameworkInstruction,
        'Also include a concise Tiebreaker Verdict with the core trade-off, one deciding question, and a concrete validation step.',
      ].join('\n\n');

      const response = await generateWithResilience((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are The Tiebreaker, an objective decision-framing advisor. Surface second-order effects, opportunity costs, and concrete trade-offs in crisp plain English without filler.',
            responseMimeType: 'application/json',
            responseSchema: buildAnalyzeSchema(activeFramework),
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini.');
      }

      const parsed = JSON.parse(rawText) as {
        title?: string;
        options?: DecisionOption[];
        prosCons?: OptionProsCons[];
        comparisonCriteria?: ComparisonCriterion[];
        swotByOption?: OptionSwot[];
        verdict?: AnalyzeDecisionResponse['verdict'];
      };

      const resolvedOptions = sanitizeOptions(parsed.options);

      const result: AnalyzeDecisionResponse = {
        title: parsed.title?.trim() || 'Decision Analysis',
        options: resolvedOptions,
        prosCons:
          activeFramework === 'pros_cons'
            ? sanitizeProsCons(resolvedOptions, parsed.prosCons)
            : null,
        comparisonCriteria:
          activeFramework === 'comparison'
            ? sanitizeComparison(resolvedOptions, parsed.comparisonCriteria)
            : null,
        swotByOption:
          activeFramework === 'swot'
            ? sanitizeSwot(resolvedOptions, parsed.swotByOption)
            : null,
        verdict: {
          coreTradeoff: parsed.verdict?.coreTradeoff || '',
          decidingQuestion: parsed.verdict?.decidingQuestion || '',
          recommendedValidation: parsed.verdict?.recommendedValidation || '',
          leaningOptionLabel: parsed.verdict?.leaningOptionLabel || 'Too close to call',
          leaningRationale: parsed.verdict?.leaningRationale || '',
        },
      };

      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  app.post('/api/decisions/framework', async (req: Request, res: Response) => {
    try {
      const {question, options, context, framework} = req.body as {
        question?: unknown;
        options?: unknown;
        context?: unknown;
        framework?: unknown;
      };

      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({error: 'Decision question is required.'});
        return;
      }

      const targetFramework = normalizeFramework(framework);
      const validOptions = Array.isArray(options)
        ? sanitizeOptions(
            options.filter(
              (o): o is DecisionOption =>
                Boolean(o && typeof o === 'object' && 'id' in o && 'label' in o),
            ),
          )
        : [];

      if (validOptions.length < 2) {
        res.status(400).json({error: 'At least two options are required.'});
        return;
      }

      const ai = getAiClient();

      const frameworkKey =
        targetFramework === 'pros_cons'
          ? 'prosCons'
          : targetFramework === 'comparison'
            ? 'comparisonCriteria'
            : 'swotByOption';

      const frameworkProp =
        targetFramework === 'pros_cons'
          ? prosConsPropertySchema
          : targetFramework === 'comparison'
            ? comparisonPropertySchema
            : swotPropertySchema;

      const instruction =
        targetFramework === 'pros_cons'
          ? 'Generate 4 sharp pros and 4 sharp cons per option with concrete 1-sentence details.'
          : targetFramework === 'comparison'
            ? 'Generate 5 to 6 tailored comparison criteria with concise assessments, fit ratings, and 1-5 scores for every option.'
            : 'Generate a 2x2 SWOT analysis (3 items each for strengths, weaknesses, opportunities, threats) for every option.';

      const prompt = [
        `Decision: "${question.trim().slice(0, 1200)}"`,
        `Options (use these exact optionIds): ${validOptions
          .map((o) => `${o.id}: "${o.label}"`)
          .join('; ')}`,
        typeof context === 'string' && context.trim()
          ? `User priorities: "${context.trim().slice(0, 1200)}"`
          : '',
        instruction,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithResilience((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are The Tiebreaker, an objective decision-framing advisor. Be concise, specific, and grounded in practical trade-offs.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                [frameworkKey]: frameworkProp,
              },
              required: [frameworkKey],
            },
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini.');
      }

      const parsed = JSON.parse(rawText) as {
        prosCons?: OptionProsCons[];
        comparisonCriteria?: ComparisonCriterion[];
        swotByOption?: OptionSwot[];
      };

      const payload: FrameworkResponse = {
        framework: targetFramework,
        ...(targetFramework === 'pros_cons'
          ? {prosCons: sanitizeProsCons(validOptions, parsed.prosCons)}
          : {}),
        ...(targetFramework === 'comparison'
          ? {
              comparisonCriteria: sanitizeComparison(
                validOptions,
                parsed.comparisonCriteria,
              ),
            }
          : {}),
        ...(targetFramework === 'swot'
          ? {swotByOption: sanitizeSwot(validOptions, parsed.swotByOption)}
          : {}),
      };

      res.json(payload);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  app.post('/api/decisions/criterion', async (req: Request, res: Response) => {
    try {
      const {question, options, context, criterionName} = req.body as {
        question?: unknown;
        options?: unknown;
        context?: unknown;
        criterionName?: unknown;
      };

      if (typeof question !== 'string' || typeof criterionName !== 'string') {
        res.status(400).json({error: 'Decision question and criterion name are required.'});
        return;
      }

      const cleanCriterion = criterionName.trim().slice(0, 120);
      if (!cleanCriterion) {
        res.status(400).json({error: 'Please provide a criterion name.'});
        return;
      }

      const validOptions = Array.isArray(options)
        ? options.filter(
            (o): o is DecisionOption =>
              Boolean(o && typeof o === 'object' && 'id' in o && 'label' in o),
          )
        : [];

      if (validOptions.length < 2) {
        res.status(400).json({error: 'At least two options are required.'});
        return;
      }

      const ai = getAiClient();

      const prompt = [
        `Decision: "${question.trim().slice(0, 1000)}"`,
        typeof context === 'string' && context.trim()
          ? `User context: "${context.trim().slice(0, 1000)}"`
          : '',
        `Options: ${validOptions.map((o) => `${o.id}: "${o.label}"`).join('; ')}`,
        `Evaluate ALL options specifically on this newly added comparison criterion: "${cleanCriterion}".`,
        `Return a single comparison criterion row with a concise description, suggested weight (1-5), and one cell per optionId.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithResilience((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are The Tiebreaker. Evaluate the requested criterion concisely and objectively across all provided options.',
            responseMimeType: 'application/json',
            responseSchema: singleCriterionSchema,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini.');
      }

      const parsed = JSON.parse(rawText) as ComparisonCriterion;
      const normalized: ComparisonCriterion = {
        id: `crit-${Date.now()}`,
        name: parsed.name?.trim() || cleanCriterion,
        description: parsed.description?.trim() || '',
        weight: clampScore(parsed.weight),
        isCustom: true,
        cells: validOptions.map((opt, idx) => {
          const match =
            parsed.cells?.find((c) => c.optionId === opt.id) ?? parsed.cells?.[idx];
          return {
            optionId: opt.id,
            assessment: match?.assessment || 'No specific difference identified',
            fit: normalizeFit(match?.fit),
            score: clampScore(match?.score),
          };
        }),
      };

      res.json(normalized);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  app.post('/api/decisions/stress-test', async (req: Request, res: Response) => {
    try {
      const {question, options, context, followUpQuestion, coreTradeoff} = req.body as {
        question?: unknown;
        options?: unknown;
        context?: unknown;
        followUpQuestion?: unknown;
        coreTradeoff?: unknown;
      };

      if (typeof question !== 'string' || typeof followUpQuestion !== 'string') {
        res.status(400).json({error: 'A follow-up question is required.'});
        return;
      }

      const cleanFollowUp = followUpQuestion.trim().slice(0, 600);
      if (!cleanFollowUp) {
        res.status(400).json({error: 'Please enter a follow-up question or scenario.'});
        return;
      }

      const validOptions = Array.isArray(options)
        ? options.filter(
            (o): o is DecisionOption =>
              Boolean(o && typeof o === 'object' && 'label' in o),
          )
        : [];

      const ai = getAiClient();

      const prompt = [
        `Decision: "${question.trim().slice(0, 1000)}"`,
        `Options: ${validOptions.map((o) => o.label).join(' vs. ')}`,
        typeof context === 'string' && context.trim()
          ? `User priorities: "${context.trim().slice(0, 1000)}"`
          : '',
        typeof coreTradeoff === 'string' && coreTradeoff.trim()
          ? `Identified core trade-off: "${coreTradeoff.trim()}"`
          : '',
        `User's stress-test or follow-up question: "${cleanFollowUp}"`,
        `Give a direct, sharp 2-4 sentence answer showing how this condition shifts the balance between the options.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithResilience((model) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'You are The Tiebreaker, a concise decision advisor. Answer stress-test scenarios directly in plain text (no markdown headers, no bullet spam, just clear analytical prose).',
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
      );

      const answer = (response.text ?? '').trim();
      if (!answer) {
        throw new Error('Empty response received from Gemini.');
      }

      res.json({answer});
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({error: formatted.message});
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({error: formatted.message});
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Tiebreaker server running on http://localhost:${PORT}`);
  });
}

startServer();
