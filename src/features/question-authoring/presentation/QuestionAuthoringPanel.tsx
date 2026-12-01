import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Eye,
  Lock,
  Plus,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AuthoringQuestionRecord,
  EvaluationCriterion,
  QuestionCreationMethod,
  QuestionDifficulty,
  QuestionVisibility,
} from '../../../core/api/platformContracts';
import { Framework, Language } from '../../../core/types/common';
import { createUniqueId } from '../../../core/utils/id';
import { QuestionType } from '../../questions/domain/entities';
import { QuestionValidationReport, validateAuthoringQuestion } from '../domain/questionValidator';

interface QuestionAuthoringPanelProps {
  questions: AuthoringQuestionRecord[];
  isDark: boolean;
  initialMode?: 'bank' | 'new';
  onSaveQuestion: (question: AuthoringQuestionRecord) => Promise<void>;
}

const QUESTION_TYPES: QuestionType[] = [
  'attention-detail',
  'react-component',
  'hooks-state',
  'api-integration',
  'pagination-infinite-scroll',
  'list-performance',
  'form-validation',
  'typescript-modelling',
  'component-architecture',
  'react-native-web',
];

function createEmptyQuestion(method: QuestionCreationMethod = 'scratch'): AuthoringQuestionRecord {
  const now = Date.now();
  return {
    id: `q-${now.toString(36)}`,
    creationMethod: method,
    version: 1,
    status: 'draft',
    isImmutable: false,
    partId: 'part-2',
    order: 1,
    title: '',
    description: '',
    instructions: [],
    questionType: '',
    difficulty: 'senior',
    framework: 'react-native',
    language: 'typescript',
    suggestedDurationMinutes: 15,
    points: 25,
    entryFile: '/App.tsx',
    starterFiles: { '/App.tsx': '' },
    dependencies: {
      react: '18.3.1',
      'react-dom': '18.3.1',
      'react-native-web': '0.19.13',
    },
    testFiles: { '/App.test.tsx': '' },
    expectedBehavior: '',
    technicalConstraints: [],
    inputOutputExamples: '',
    acceptanceCriteria: [],
    rubricCriteria: [],
    evaluationCriteria: [],
    visibility: 'assessment',
    previewConfig: { enabled: true, defaultDeviceFrame: 'mobile' },
    requiresApproachExplanation: true,
    createdAt: now,
    updatedAt: now,
  };
}

function createEmptyCriterion(): EvaluationCriterion {
  return {
    id: createUniqueId('crit'),
    name: '',
    description: '',
    weight: 0,
    expectedBehavior: '',
    requiredEdgeCases: [],
    evaluationGuidance: '',
    criticalFailureCondition: '',
    mode: 'hybrid',
  };
}

function FieldError({ field, report }: { field: string; report: QuestionValidationReport }) {
  const list = report.byField[field];
  if (!list || list.length === 0) return null;
  return (
    <div className="text-[11px] text-rose-400 space-y-0.5 mt-0.5">
      {list.map((item, idx) => (
        <div key={`${field}-${idx}`}>{item.message}</div>
      ))}
    </div>
  );
}

/**
 * Recruiter Question Bank supporting only manual authoring from scratch or copy/paste
 * existing content, field-level + summary validation, custom weighted rubrics,
 * candidate preview, and immutable published versions.
 */
export function QuestionAuthoringPanel({
  questions,
  isDark,
  initialMode = 'bank',
  onSaveQuestion,
}: QuestionAuthoringPanelProps) {
  const [draft, setDraft] = useState<AuthoringQuestionRecord>(() => createEmptyQuestion('scratch'));
  const [isNew, setIsNew] = useState(true);
  const [showPasteModal, setShowPasteModal] = useState(false);

  // Method B copy/paste fields
  const [pasteDescriptionBlock, setPasteDescriptionBlock] = useState('');
  const [pasteInstructionsBlock, setPasteInstructionsBlock] = useState('');
  const [pasteStarterCode, setPasteStarterCode] = useState('');
  const [pasteIoExamples, setPasteIoExamples] = useState('');
  const [pasteAcceptanceBlock, setPasteAcceptanceBlock] = useState('');
  const [pasteTestsBlock, setPasteTestsBlock] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const [showPreview, setShowPreview] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (initialMode === 'new') {
      setDraft(createEmptyQuestion('scratch'));
      setIsNew(true);
      setSaveMessage(null);
      setSaveError(null);
    }
  }, [initialMode]);

  const existingIds = useMemo(() => new Set(questions.map((q) => q.id)), [questions]);
  const validation = useMemo(
    () => validateAuthoringQuestion(draft, existingIds, isNew),
    [draft, existingIds, isNew]
  );

  const rubric = draft.rubricCriteria ?? [];
  const totalRubricWeight = rubric.reduce(
    (sum, c) => sum + (Number.isFinite(c.weight) ? c.weight : 0),
    0
  );

  const handleSelectExisting = (q: AuthoringQuestionRecord) => {
    setDraft(JSON.parse(JSON.stringify(q)) as AuthoringQuestionRecord);
    setIsNew(false);
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleDuplicate = (q: AuthoringQuestionRecord) => {
    const now = Date.now();
    setDraft({
      ...(JSON.parse(JSON.stringify(q)) as AuthoringQuestionRecord),
      id: `${q.id}-copy-${now.toString(36).slice(-4)}`,
      creationMethod: 'copy-paste',
      title: `${q.title} (Copy)`,
      version: 1,
      status: 'draft',
      isImmutable: false,
      createdAt: now,
      updatedAt: now,
    });
    setIsNew(true);
    setSaveMessage('Duplicated question into editable draft.');
    setSaveError(null);
  };

  const handleApplyPastedContent = () => {
    setPasteError(null);
    const hasAnyInput = [
      pasteDescriptionBlock,
      pasteInstructionsBlock,
      pasteStarterCode,
      pasteIoExamples,
      pasteAcceptanceBlock,
      pasteTestsBlock,
    ].some((v) => v.trim().length > 0);

    if (!hasAnyInput) {
      setPasteError('Paste question details into at least one field before applying.');
      return;
    }

    const lines = pasteDescriptionBlock
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const derivedTitle = lines[0]?.replace(/^#+\s*/, '') || draft.title;
    const derivedDesc =
      lines.length > 1 ? lines.slice(1).join('\n') : lines[0] || draft.description;

    if (derivedTitle.trim().length < 5 || derivedDesc.trim().length < 15) {
      setPasteError(
        'Title (first line, >= 5 chars) and description (>= 15 chars) could not be mapped cleanly.'
      );
      return;
    }

    const parsedInstructions = pasteInstructionsBlock
      .split('\n')
      .map((l) => l.trim().replace(/^[-*]\s*/, ''))
      .filter(Boolean);

    const parsedAcceptance = pasteAcceptanceBlock
      .split('\n')
      .map((l) => l.trim().replace(/^[-*]\s*/, ''))
      .filter(Boolean);

    const testKey = Object.keys(draft.testFiles)[0] || '/App.test.tsx';
    const ioLines = pasteIoExamples
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    setDraft((prev) => ({
      ...prev,
      creationMethod: 'copy-paste',
      title: derivedTitle,
      description: derivedDesc,
      instructions: parsedInstructions.length > 0 ? parsedInstructions : prev.instructions,
      starterFiles: pasteStarterCode.trim()
        ? { ...prev.starterFiles, [prev.entryFile]: pasteStarterCode }
        : prev.starterFiles,
      inputOutputExamples: pasteIoExamples.trim() || prev.inputOutputExamples,
      technicalConstraints:
        ioLines.length > 0
          ? [...(prev.technicalConstraints ?? []), ...ioLines]
          : prev.technicalConstraints,
      acceptanceCriteria: parsedAcceptance.length > 0 ? parsedAcceptance : prev.acceptanceCriteria,
      expectedBehavior:
        prev.expectedBehavior ||
        (parsedAcceptance.length > 0
          ? parsedAcceptance.join('\n')
          : derivedDesc.length >= 10
            ? derivedDesc
            : ''),
      testFiles: pasteTestsBlock.trim()
        ? { ...prev.testFiles, [testKey]: pasteTestsBlock }
        : prev.testFiles,
    }));

    setShowPasteModal(false);
    setSaveMessage('Pasted content mapped into draft editor. Review and refine before saving.');
  };

  const handleLanguageChange = (lang: Language) => {
    const isJs = lang === 'javascript';
    const nextEntry = isJs ? '/App.jsx' : '/App.tsx';
    const currentCode = draft.starterFiles[draft.entryFile] ?? '';
    const testKey = Object.keys(draft.testFiles)[0] || '/App.test.tsx';
    const nextTestKey = isJs ? '/App.test.jsx' : '/App.test.tsx';
    const currentTest = draft.testFiles[testKey] ?? '';

    setDraft({
      ...draft,
      language: lang,
      entryFile: nextEntry,
      starterFiles: { [nextEntry]: currentCode },
      testFiles: { [nextTestKey]: currentTest },
    });
  };

  const handleSaveWithStatus = async (targetStatus: AuthoringQuestionRecord['status']) => {
    setSaveMessage(null);
    setSaveError(null);

    if ((targetStatus === 'validated' || targetStatus === 'published') && !validation.valid) {
      setSaveError('Resolve all validation errors before validating or publishing.');
      return;
    }

    try {
      await onSaveQuestion({
        ...draft,
        status: targetStatus,
        isImmutable: targetStatus === 'published' ? true : draft.isImmutable,
      });
      setIsNew(false);
      setSaveMessage(
        targetStatus === 'published'
          ? draft.isImmutable
            ? `Published immutable version v${draft.version + 1}.`
            : `Published question v${draft.version}.`
          : `Saved question as ${targetStatus}.`
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save question.');
    }
  };

  const entryStarterCode = draft.starterFiles[draft.entryFile] ?? '';
  const testFileKey = Object.keys(draft.testFiles)[0] ?? '/App.test.tsx';
  const testCode = draft.testFiles[testFileKey] ?? '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-start gap-4">
      {/* Left: Empty or Recruiter-Authored Question Bank List */}
      <div
        className={`lg:col-span-4 rounded-xl border p-3.5 space-y-3 max-h-[82vh] overflow-y-auto ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Question Bank ({questions.length})</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDraft(createEmptyQuestion('scratch'));
                setIsNew(true);
                setSaveMessage(null);
                setSaveError(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Write from Scratch</span>
            </button>
          </div>
        </div>

        {questions.length === 0 ? (
          <div
            className={`rounded-lg border border-dashed p-5 text-center text-xs space-y-2 ${
              isDark ? 'border-[#2e3038] text-[#a1a1aa]' : 'border-gray-300 text-gray-600'
            }`}
          >
            <p className="font-semibold">Question Bank is empty.</p>
            <p className="opacity-80">
              No preloaded questions are provided. Write a question from scratch or paste existing
              question content on the right.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {questions.map((q) => (
              <div
                key={`${q.id}-v${q.version}`}
                onClick={() => handleSelectExisting(q)}
                className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                  draft.id === q.id && !isNew
                    ? 'border-blue-500 bg-blue-600/10'
                    : isDark
                      ? 'border-[#26272d] bg-[#111215] hover:border-[#3f3f46]'
                      : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-semibold truncate">{q.title || q.id}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="px-1.5 py-0.5 rounded bg-current/10 text-[10px] font-mono">
                      v{q.version}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-current/10 text-[10px] capitalize">
                      {q.status}
                    </span>
                    {q.isImmutable && (
                      <Lock
                        className="w-3 h-3 text-emerald-400"
                        aria-label="Immutable published version"
                      />
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between mt-1 opacity-70 text-[11px]">
                  <span>
                    {q.framework} · {q.language} · {q.points} pts
                  </span>
                  <button
                    type="button"
                    title="Copy question into new draft"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDuplicate(q);
                    }}
                    className="p-1 rounded hover:bg-current/10 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Question Authoring & Validation Workspace */}
      <div
        className={`lg:col-span-8 rounded-xl border p-5 space-y-4 ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap border-b border-current/10 pb-3">
          <div>
            <h2 className="text-base font-bold">
              {isNew ? 'Create Question' : `Edit Question (${draft.id} · v${draft.version})`}
            </h2>
            <p className="text-[11px] opacity-65">
              Creation Mode:{' '}
              <strong>
                {draft.creationMethod === 'copy-paste' ? 'Copy & Paste' : 'Write from Scratch'}
              </strong>
            </p>
            {draft.isImmutable && (
              <p className="text-[11px] text-amber-400 mt-0.5">
                Published version v{draft.version} is immutable. Saving edits creates v
                {draft.version + 1} without modifying published assessments.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPasteModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-current/20 hover:bg-current/10 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Copy &amp; Paste Question</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-current/20 hover:bg-current/10 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Candidate View</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="opacity-75">Question ID</span>
            <input
              value={draft.id}
              disabled={!isNew}
              onChange={(e) => setDraft({ ...draft, id: e.target.value })}
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none disabled:opacity-60 ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
            <FieldError field="id" report={validation} />
          </label>

          <label className="space-y-1">
            <span className="opacity-75">Title</span>
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Enter question title"
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
            <FieldError field="title" report={validation} />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="opacity-75">Description</span>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder="Describe the problem statement, context, and goals..."
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
            <FieldError field="description" report={validation} />
          </label>

          <label className="space-y-1">
            <span className="opacity-75">Question Type</span>
            <select
              value={draft.questionType}
              onChange={(e) =>
                setDraft({ ...draft, questionType: e.target.value as QuestionType | '' })
              }
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            >
              <option value="">-- Select question type --</option>
              {QUESTION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <FieldError field="questionType" report={validation} />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="opacity-75">Framework</span>
              <select
                value={draft.framework}
                onChange={(e) => setDraft({ ...draft, framework: e.target.value as Framework })}
                className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <option value="react-native">React Native</option>
                <option value="react">React</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="opacity-75">Language</span>
              <select
                value={draft.language}
                onChange={(e) => handleLanguageChange(e.target.value as Language)}
                className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <option value="typescript">TypeScript</option>
                <option value="javascript">JavaScript</option>
              </select>
            </label>
            <div className="col-span-2">
              <FieldError field="framework" report={validation} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="opacity-75">Difficulty</span>
              <select
                value={draft.difficulty}
                onChange={(e) =>
                  setDraft({ ...draft, difficulty: e.target.value as QuestionDifficulty })
                }
                className={`w-full px-2 py-1.5 rounded-lg border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <option value="junior">Junior</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
                <option value="lead">Lead</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="opacity-75">Minutes</span>
              <input
                type="number"
                min={1}
                value={draft.suggestedDurationMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, suggestedDurationMinutes: Number(e.target.value) })
                }
                className={`w-full px-2 py-1.5 rounded-lg border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              />
              <FieldError field="suggestedDurationMinutes" report={validation} />
            </label>

            <label className="space-y-1">
              <span className="opacity-75">Weight (pts)</span>
              <input
                type="number"
                min={1}
                value={draft.points}
                onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) })}
                className={`w-full px-2 py-1.5 rounded-lg border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              />
              <FieldError field="points" report={validation} />
            </label>
          </div>

          <label className="space-y-1">
            <span className="opacity-75">Visibility</span>
            <select
              value={draft.visibility}
              onChange={(e) =>
                setDraft({ ...draft, visibility: e.target.value as QuestionVisibility })
              }
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            >
              <option value="assessment">Assessment Only</option>
              <option value="practice">Practice Only</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="opacity-75">Instructions (one bullet per line)</span>
            <textarea
              rows={3}
              value={draft.instructions.join('\n')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  instructions: e.target.value.split('\n'),
                })
              }
              placeholder="Write clear candidate requirements (one line per bullet)..."
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
            <FieldError field="instructions" report={validation} />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="opacity-75">Expected Behaviour</span>
            <textarea
              rows={2}
              value={draft.expectedBehavior}
              onChange={(e) => setDraft({ ...draft, expectedBehavior: e.target.value })}
              placeholder="Document expected candidate solution behavior and acceptance outcomes..."
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
            <FieldError field="expectedBehavior" report={validation} />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="opacity-75">
              Technical Constraints &amp; Input/Output Examples (optional, one per line)
            </span>
            <textarea
              rows={2}
              value={(draft.technicalConstraints ?? []).join('\n')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  technicalConstraints: e.target.value.split('\n').filter((l) => l.trim()),
                })
              }
              placeholder="e.g. Never trigger duplicate requests for the same cursor..."
              className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="opacity-75">Minimal Starter Code ({draft.entryFile})</span>
            <textarea
              rows={5}
              value={entryStarterCode}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  starterFiles: {
                    ...draft.starterFiles,
                    [draft.entryFile]: e.target.value,
                  },
                })
              }
              placeholder="Enter or paste minimal starter skeleton (imports, signature, empty body)..."
              className={`w-full px-2.5 py-1.5 rounded-lg border font-mono text-[11px] outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
            <FieldError field="starterFiles" report={validation} />
            <FieldError field="entryFile" report={validation} />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="opacity-75">Test Specifications ({testFileKey})</span>
            <textarea
              rows={4}
              value={testCode}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  testFiles: {
                    ...draft.testFiles,
                    [testFileKey]: e.target.value,
                  },
                })
              }
              placeholder="describe('...', () => { it('...', () => { ... }); });"
              className={`w-full px-2.5 py-1.5 rounded-lg border font-mono text-[11px] outline-none ${
                isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
              }`}
            />
            <FieldError field="testFiles" report={validation} />
          </label>
        </div>

        {/* Weighted Recruiter Rubric Builder */}
        <div
          className={`rounded-xl border p-3.5 space-y-3 text-xs ${
            isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="font-bold">Evaluation Rubric Criteria (Total must equal 100%)</div>
              <div className="text-[11px] opacity-70">
                Current Total Weight:{' '}
                <strong
                  className={totalRubricWeight === 100 ? 'text-emerald-400' : 'text-amber-400'}
                >
                  {totalRubricWeight}%
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  rubricCriteria: [...rubric, createEmptyCriterion()],
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Criterion</span>
            </button>
          </div>

          {rubric.length === 0 ? (
            <p className="text-[11px] opacity-70">
              No rubric criteria configured yet. Add weighted criteria (e.g. Functional correctness
              40%, State management 30%, Edge cases 30%).
            </p>
          ) : (
            <div className="space-y-2.5">
              {rubric.map((crit, idx) => (
                <div
                  key={crit.id}
                  className={`rounded-lg border p-3 space-y-2 ${
                    isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      value={crit.name}
                      onChange={(e) => {
                        const next = [...rubric];
                        next[idx] = { ...crit, name: e.target.value };
                        setDraft({ ...draft, rubricCriteria: next });
                      }}
                      placeholder="Criterion name (e.g. Functional correctness)"
                      className={`sm:col-span-6 px-2 py-1 rounded border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    />
                    <select
                      value={crit.mode}
                      onChange={(e) => {
                        const next = [...rubric];
                        next[idx] = {
                          ...crit,
                          mode: e.target.value as EvaluationCriterion['mode'],
                        };
                        setDraft({ ...draft, rubricCriteria: next });
                      }}
                      className={`sm:col-span-3 px-2 py-1 rounded border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    >
                      <option value="automated">Automated</option>
                      <option value="human">Human Review</option>
                      <option value="hybrid">Hybrid</option>
                    </select>
                    <div className="sm:col-span-2 flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={crit.weight}
                        onChange={(e) => {
                          const next = [...rubric];
                          next[idx] = { ...crit, weight: Number(e.target.value) };
                          setDraft({ ...draft, rubricCriteria: next });
                        }}
                        className={`w-full px-2 py-1 rounded border outline-none ${
                          isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                        }`}
                      />
                      <span>%</span>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove criterion"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          rubricCriteria: rubric.filter((_, i) => i !== idx),
                        })
                      }
                      className="sm:col-span-1 p-1 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      value={crit.description}
                      onChange={(e) => {
                        const next = [...rubric];
                        next[idx] = { ...crit, description: e.target.value };
                        setDraft({ ...draft, rubricCriteria: next });
                      }}
                      placeholder="Description & evaluation guidance..."
                      className={`px-2 py-1 rounded border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    />
                    <input
                      value={crit.criticalFailureCondition ?? ''}
                      onChange={(e) => {
                        const next = [...rubric];
                        next[idx] = { ...crit, criticalFailureCondition: e.target.value };
                        setDraft({ ...draft, rubricCriteria: next });
                      }}
                      placeholder="Required edge cases / critical failure condition..."
                      className={`px-2 py-1 rounded border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
          <FieldError field="rubricCriteria" report={validation} />
          <FieldError field="evaluationCriteria" report={validation} />
        </div>

        {/* Consolidated Validation Summary */}
        <div
          className={`rounded-xl border p-3 text-xs space-y-1.5 ${
            validation.valid
              ? 'border-emerald-500/30 bg-emerald-500/5'
              : 'border-rose-500/35 bg-rose-500/10'
          }`}
        >
          <div className="flex items-center gap-1.5 font-semibold">
            {validation.valid ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-400">Validation Passed</span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-rose-400" />
                <span className="text-rose-400">
                  {validation.issues.length} Validation Issue(s) Remaining Before Publish
                </span>
              </>
            )}
          </div>
          {validation.issues.map((issue, idx) => (
            <div key={`${issue.field}-${idx}`} className="text-[11px] opacity-90">
              • <strong>{issue.field}:</strong> {issue.message}
            </div>
          ))}
        </div>

        {saveMessage && <div className="text-xs text-emerald-400">{saveMessage}</div>}
        {saveError && <div className="text-xs text-rose-400">{saveError}</div>}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-current/10">
          <button
            type="button"
            onClick={() => void handleSaveWithStatus('draft')}
            className="px-3 py-1.5 rounded-lg text-xs border border-current/20 hover:bg-current/10 cursor-pointer"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => void handleSaveWithStatus('validated')}
            className="px-3 py-1.5 rounded-lg text-xs bg-amber-600/20 text-amber-300 hover:bg-amber-600/30 cursor-pointer"
          >
            Mark Validated
          </button>
          <button
            type="button"
            onClick={() => void handleSaveWithStatus('published')}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{draft.isImmutable ? `Publish v${draft.version + 1}` : 'Publish'}</span>
          </button>
        </div>
      </div>

      {/* Method B: Copy & Paste Question Modal */}
      {showPasteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border p-5 space-y-3 text-xs ${
              isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Copy &amp; Paste Existing Question Content</h3>
              <button
                type="button"
                aria-label="Close Paste Modal"
                onClick={() => setShowPasteModal(false)}
                className="p-1 rounded hover:bg-current/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="opacity-75">
              Paste your existing specification below. After applying, you can inspect and refine
              every field before saving.
            </p>

            <label className="block space-y-1">
              <span className="opacity-75">Title &amp; Description (first line = title)</span>
              <textarea
                rows={3}
                value={pasteDescriptionBlock}
                onChange={(e) => setPasteDescriptionBlock(e.target.value)}
                placeholder="Paged Transaction List&#10;Build a cursor-paginated React Native list component..."
                className={`w-full p-2 rounded-lg border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              />
            </label>

            <label className="block space-y-1">
              <span className="opacity-75">Instructions (one bullet per line)</span>
              <textarea
                rows={3}
                value={pasteInstructionsBlock}
                onChange={(e) => setPasteInstructionsBlock(e.target.value)}
                placeholder="- Load first page on mount&#10;- Prevent duplicate concurrent requests"
                className={`w-full p-2 rounded-lg border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="opacity-75">Minimal Starter Code</span>
                <textarea
                  rows={4}
                  value={pasteStarterCode}
                  onChange={(e) => setPasteStarterCode(e.target.value)}
                  className={`w-full p-2 rounded-lg border font-mono text-[11px] outline-none ${
                    isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </label>
              <label className="block space-y-1">
                <span className="opacity-75">Test Specifications</span>
                <textarea
                  rows={4}
                  value={pasteTestsBlock}
                  onChange={(e) => setPasteTestsBlock(e.target.value)}
                  className={`w-full p-2 rounded-lg border font-mono text-[11px] outline-none ${
                    isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="opacity-75">Input / Output Examples</span>
                <textarea
                  rows={2}
                  value={pasteIoExamples}
                  onChange={(e) => setPasteIoExamples(e.target.value)}
                  className={`w-full p-2 rounded-lg border outline-none ${
                    isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </label>
              <label className="block space-y-1">
                <span className="opacity-75">Acceptance Criteria</span>
                <textarea
                  rows={2}
                  value={pasteAcceptanceBlock}
                  onChange={(e) => setPasteAcceptanceBlock(e.target.value)}
                  className={`w-full p-2 rounded-lg border outline-none ${
                    isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </label>
            </div>

            {pasteError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-300"
              >
                {pasteError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-3 py-1.5 rounded-lg border border-current/20 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyPastedContent}
                className="px-3.5 py-1.5 rounded-lg font-semibold bg-blue-600 text-white cursor-pointer"
              >
                Apply to Question
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate View Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border p-5 space-y-4 ${
              isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-3">
              <div>
                <h3 className="font-bold text-sm">Candidate Experience Preview</h3>
                <p className="text-[11px] opacity-65">
                  {draft.framework} · {draft.language} · ~{draft.suggestedDurationMinutes} min ·{' '}
                  {draft.points} pts
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Preview"
                onClick={() => setShowPreview(false)}
                className="p-1 rounded hover:bg-current/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <div className="font-bold text-base">{draft.title || 'Untitled Question'}</div>
                <p className="opacity-80">{draft.description}</p>
                <ul className="list-disc pl-4 space-y-1 opacity-85">
                  {draft.instructions.filter(Boolean).map((inst, i) => (
                    <li key={`${i}-${inst}`}>{inst}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-1.5">
                <div className="font-semibold opacity-70">{draft.entryFile}</div>
                <pre
                  className={`p-3 rounded-lg border font-mono text-[11px] overflow-auto max-h-64 ${
                    isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  {entryStarterCode}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
