import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpenCheck,
  CheckCircle2,
  Download,
  Eye,
  FileCode2,
  LayoutDashboard,
  Lock,
  Pause,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  AssessmentDefinitionRecord,
  AssessmentInvitation,
  AssessmentQuestionConfig,
  AuthoringQuestionRecord,
  CandidateSessionDetail,
  CandidateSessionSummary,
  ClipboardPolicy,
  CriterionScoreRecord,
  HumanJudgementNotes,
  RecruiterDashboardOverview,
} from '../../../core/api/platformContracts';
import { Framework, Language } from '../../../core/types/common';
import { createUniqueId } from '../../../core/utils/id';
import { platformClient } from '../../../infrastructure/api/platformClient';
import {
  DEFAULT_STRICT_MONITORING_POLICY,
  RELAXED_MONITORING_POLICY,
} from '../../monitoring/domain/monitoringPolicy';
import { QuestionAuthoringPanel } from '../../question-authoring/presentation/QuestionAuthoringPanel';
import { DEFAULT_TIMER_THRESHOLDS } from '../../timer/domain/timerRules';
import { computeCriterionWeightedTotal } from '../domain/evaluationService';

interface RecruiterDashboardProps {
  isDark: boolean;
  onExit: () => void;
}

type RecruiterSection = 'overview' | 'assessments' | 'candidates' | 'questions';

function createEmptyAssessmentDraft(): AssessmentDefinitionRecord {
  const now = Date.now();
  return {
    id: `assess-${now.toString(36)}`,
    version: 1,
    status: 'draft',
    isImmutable: false,
    title: '',
    roleLabel: '',
    description: '',
    framework: 'react-native',
    language: 'typescript',
    durationMinutes: 60,
    totalScore: 0,
    parts: [],
    questionIds: [],
    assessmentQuestions: [],
    monitoringPolicy: DEFAULT_STRICT_MONITORING_POLICY,
    clipboardPolicy: 'strict-question-scoped',
    recoveryPolicy: 'restore-last-question',
    warningThresholds: DEFAULT_TIMER_THRESHOLDS,
    submissionRules: {
      allowEarlySubmission: true,
      requireConfirmation: true,
      autoSubmitOnExpiry: true,
      preventResubmitAfterInvalidation: true,
    },
    resultAvailability: 'manual',
    retentionDays: 90,
    updatedAt: now,
  };
}

function buildInitialCriterionScores(detail: CandidateSessionDetail): CriterionScoreRecord[] {
  if (detail.evaluation && detail.evaluation.criterionScores.length > 0) {
    return detail.evaluation.criterionScores;
  }
  const rows: CriterionScoreRecord[] = [];
  for (const q of detail.questions) {
    if (q.rubricCriteria.length > 0) {
      for (const c of q.rubricCriteria) {
        rows.push({
          questionId: q.questionId,
          criterionId: c.id,
          criterionName: `${q.title}: ${c.name}`,
          weight: c.weight,
          scorePercent: 0,
          weightedContribution: 0,
          evaluationSource: c.mode,
          evidenceType: q.automatedSummary.testsExecuted ? 'test-result' : 'source-code',
          evidenceReference: '',
          justification: '',
        });
      }
    } else {
      rows.push({
        questionId: q.questionId,
        criterionId: `${q.questionId}-overall`,
        criterionName: `${q.title}: Implementation & Requirements`,
        weight: 100,
        scorePercent: 0,
        weightedContribution: 0,
        evaluationSource: 'human',
        evidenceType: 'source-code',
        evidenceReference: '',
        justification: '',
      });
    }
  }
  return rows;
}

const EMPTY_HUMAN_NOTES: HumanJudgementNotes = {
  architecture: '',
  readability: '',
  maintainability: '',
  problemSolvingApproach: '',
  tradeoffsAndAlternativeApproaches: '',
};

/**
 * Recruiter Dashboard backed by recruiter-authored assessments, manual question authoring,
 * immutable versioning, and candidate-code-driven evaluation traceability.
 */
export function RecruiterDashboard({ isDark, onExit }: RecruiterDashboardProps) {
  const [section, setSection] = useState<RecruiterSection>('overview');

  const [overview, setOverview] = useState<RecruiterDashboardOverview | null>(null);
  const [candidates, setCandidates] = useState<CandidateSessionSummary[]>([]);
  const [totalCandidates, setTotalCandidates] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [assessments, setAssessments] = useState<AssessmentDefinitionRecord[]>([]);
  const [assessmentTab, setAssessmentTab] = useState<'all' | AssessmentDefinitionRecord['status']>(
    'all'
  );
  const [questions, setQuestions] = useState<AuthoringQuestionRecord[]>([]);
  const [invitations, setInvitations] = useState<AssessmentInvitation[]>([]);

  // Assessment Builder state
  const [editingAssessment, setEditingAssessment] = useState<AssessmentDefinitionRecord | null>(
    null
  );
  const [assessSaveError, setAssessSaveError] = useState<string | null>(null);
  const [assessSaveMsg, setAssessSaveMsg] = useState<string | null>(null);
  const [confirmAssessmentSelection, setConfirmAssessmentSelection] = useState(false);
  const [previewAssessmentModal, setPreviewAssessmentModal] = useState(false);

  // Invitation form
  const [inviteTargetAssessmentId, setInviteTargetAssessmentId] = useState<string | null>(null);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');

  // Candidate evaluation state
  const [selectedDetail, setSelectedDetail] = useState<CandidateSessionDetail | null>(null);
  const [criterionScores, setCriterionScores] = useState<CriterionScoreRecord[]>([]);
  const [humanNotes, setHumanNotes] = useState<HumanJudgementNotes>(EMPTY_HUMAN_NOTES);
  const [recommendation, setRecommendation] = useState<
    'Strong Hire' | 'Hire' | 'Needs Review' | 'No Hire'
  >('Hire');
  const [reviewerNoteInput, setReviewerNoteInput] = useState('');
  const [evalSavedMsg, setEvalSavedMsg] = useState<string | null>(null);
  const [evalErrorMsg, setEvalErrorMsg] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    const [dash, assessList, qList, invList] = await Promise.all([
      platformClient.getRecruiterDashboard(page, 10, search, statusFilter),
      platformClient.listAssessments(true),
      platformClient.listQuestions(),
      platformClient.listInvitations(),
    ]);
    setOverview(dash.overview);
    setCandidates(dash.items);
    setTotalCandidates(dash.total);
    setAssessments(assessList);
    setQuestions(qList);
    setInvitations(invList);
  }, [page, search, statusFilter]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const handleOpenNewAssessment = () => {
    setEditingAssessment(createEmptyAssessmentDraft());
    setConfirmAssessmentSelection(false);
    setAssessSaveError(null);
    setAssessSaveMsg(null);
    setSection('assessments');
  };

  const handleEditAssessment = (record: AssessmentDefinitionRecord) => {
    setEditingAssessment(JSON.parse(JSON.stringify(record)) as AssessmentDefinitionRecord);
    setConfirmAssessmentSelection(false);
    setAssessSaveError(null);
    setAssessSaveMsg(null);
  };

  const handleToggleQuestionInAssessment = (q: AuthoringQuestionRecord) => {
    if (!editingAssessment) return;
    const currentList = editingAssessment.assessmentQuestions ?? [];
    const exists = currentList.some((item) => item.questionId === q.id);
    const nextList: AssessmentQuestionConfig[] = exists
      ? currentList.filter((item) => item.questionId !== q.id)
      : [
          ...currentList,
          {
            questionId: q.id,
            questionVersion: q.version,
            order: currentList.length + 1,
            weight: q.points,
            suggestedDurationMinutes: q.suggestedDurationMinutes,
          },
        ];

    const reordered = nextList.map((item, idx) => ({ ...item, order: idx + 1 }));
    setEditingAssessment({
      ...editingAssessment,
      assessmentQuestions: reordered,
      questionIds: reordered.map((item) => item.questionId),
      totalScore: reordered.reduce((sum, item) => sum + item.weight, 0),
    });
  };

  const handleMoveQuestion = (index: number, delta: -1 | 1) => {
    if (!editingAssessment) return;
    const list = [...(editingAssessment.assessmentQuestions ?? [])];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    const reordered = list.map((item, idx) => ({ ...item, order: idx + 1 }));
    setEditingAssessment({
      ...editingAssessment,
      assessmentQuestions: reordered,
      questionIds: reordered.map((item) => item.questionId),
    });
  };

  const handleSaveAssessment = async (targetStatus: 'draft' | 'published') => {
    if (!editingAssessment) return;
    setAssessSaveError(null);
    setAssessSaveMsg(null);

    if (targetStatus === 'published' && !confirmAssessmentSelection) {
      setAssessSaveError('Confirm selected questions and scoring weights before publishing.');
      return;
    }

    try {
      const saved = await platformClient.saveAssessment({
        ...editingAssessment,
        status: targetStatus,
      });
      setEditingAssessment(saved);
      setConfirmAssessmentSelection(false);
      setAssessSaveMsg(
        targetStatus === 'published'
          ? `Published immutable assessment "${saved.title}" (v${saved.version}).`
          : `Saved draft assessment "${saved.title}" (v${saved.version}).`
      );
      await refreshData();
    } catch (err) {
      setAssessSaveError(err instanceof Error ? err.message : 'Unable to save assessment.');
    }
  };

  const handleInspectCandidate = async (sessionId: string) => {
    const detail = await platformClient.getCandidateDetail(sessionId);
    setSelectedDetail(detail);
    setEvalSavedMsg(null);
    setEvalErrorMsg(null);
    setCriterionScores(buildInitialCriterionScores(detail));
    if (detail.evaluation) {
      setHumanNotes(detail.evaluation.humanJudgement);
      setRecommendation(detail.evaluation.recommendation);
      setReviewerNoteInput('');
    } else {
      setHumanNotes(EMPTY_HUMAN_NOTES);
      setRecommendation('Hire');
      setReviewerNoteInput('');
    }
  };

  const handleSaveEvaluation = async () => {
    if (!selectedDetail) return;
    setEvalErrorMsg(null);
    setEvalSavedMsg(null);

    const automatedByQuestion: Record<
      string,
      CandidateSessionDetail['questions'][number]['automatedSummary']
    > = {};
    for (const q of selectedDetail.questions) {
      automatedByQuestion[q.questionId] = q.automatedSummary;
    }

    const existingNotes = selectedDetail.evaluation?.reviewerNotes ?? [];
    const nextNotes = reviewerNoteInput.trim()
      ? [
          ...existingNotes,
          {
            id: createUniqueId('note'),
            author: 'Local Recruiter',
            note: reviewerNoteInput.trim(),
            createdAt: Date.now(),
          },
        ]
      : existingNotes;

    try {
      await platformClient.saveEvaluation(selectedDetail.summary.sessionId, {
        assessmentId: selectedDetail.summary.assessmentId,
        assessmentVersion: selectedDetail.summary.assessmentVersion,
        automatedByQuestion,
        criterionScores: criterionScores.map((c) => ({
          ...c,
          weightedContribution: Number(((c.scorePercent * c.weight) / 100).toFixed(2)),
        })),
        humanJudgement: humanNotes,
        recommendation,
        reviewerNotes: nextNotes,
      });
      setReviewerNoteInput('');
      setEvalSavedMsg('Evidence-backed evaluation saved.');
      await handleInspectCandidate(selectedDetail.summary.sessionId);
      await refreshData();
    } catch (err) {
      setEvalErrorMsg(err instanceof Error ? err.message : 'Unable to save evaluation.');
    }
  };

  const handleExportReport = () => {
    if (!selectedDetail) return;
    const blob = new Blob([JSON.stringify(selectedDetail, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedDetail.summary.candidateReference}-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleAssessments =
    assessmentTab === 'all' ? assessments : assessments.filter((a) => a.status === assessmentTab);
  const eligibleQuestions = questions.filter(
    (q) => q.status === 'validated' || q.status === 'published'
  );
  const { normalizedScore } = computeCriterionWeightedTotal(criterionScores);

  return (
    <div
      className={`min-h-screen flex flex-col ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      <header
        className={`px-6 py-3 border-b flex items-center justify-between gap-4 flex-wrap ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 text-xs opacity-75 hover:opacity-100 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
          <div>
            <div className="text-sm font-bold">CodeBench Recruiter Dashboard</div>
            <div className="text-[11px] opacity-65">
              Recruiter-Authored Workspace · Local browser persistence
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'overview', label: 'Overview', icon: LayoutDashboard },
              { id: 'assessments', label: 'Assessments', icon: BookOpenCheck },
              { id: 'candidates', label: 'Submissions & Reviews', icon: Users },
              { id: 'questions', label: 'Question Bank', icon: FileCode2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSelectedDetail(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : isDark
                      ? 'hover:bg-[#23252d]'
                      : 'hover:bg-gray-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 space-y-6">
        {section === 'overview' && overview && (
          <div className="space-y-6">
            {overview.totalAssessmentsCreated === 0 && questions.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed p-8 text-center space-y-4 ${
                  isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                }`}
              >
                <h1 className="text-lg font-bold">Welcome to Your Recruiter Workspace</h1>
                <p className="text-xs opacity-75 max-w-xl mx-auto leading-relaxed">
                  No predefined assessment sets or sample questions are loaded. Start by authoring
                  your own questions in the Question Bank (from scratch or via copy &amp; paste),
                  then assemble and publish your custom assessment.
                </p>
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setSection('questions')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Question</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenNewAssessment}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Assessment</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                  {[
                    { label: 'Draft Assessments', value: overview.draftAssessments },
                    { label: 'Published', value: overview.publishedAssessments },
                    { label: 'Active Sessions', value: overview.activeSessions },
                    { label: 'Completed', value: overview.completedSessions },
                    { label: 'Invalidated', value: overview.invalidatedSessions },
                    { label: 'Expired', value: overview.expiredSessions },
                    { label: 'Pending Review', value: overview.pendingReviews },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className={`rounded-xl border p-3.5 ${
                        isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
                      }`}
                    >
                      <div className="text-[11px] opacity-65">{stat.label}</div>
                      <div className="text-xl font-bold mt-1">{stat.value}</div>
                    </div>
                  ))}
                </div>

                <div
                  className={`rounded-xl border p-5 space-y-3 ${
                    isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">Recent Candidate Submissions</h2>
                    <button
                      type="button"
                      onClick={handleOpenNewAssessment}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-blue-600 text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create Assessment</span>
                    </button>
                  </div>
                  {overview.recentSubmissions.length === 0 ? (
                    <p className="text-xs opacity-65">
                      No candidate assessment sessions recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {overview.recentSubmissions.map((sub) => (
                        <div
                          key={sub.sessionId}
                          onClick={() => {
                            setSection('candidates');
                            void handleInspectCandidate(sub.sessionId);
                          }}
                          className={`p-3 rounded-lg border flex items-center justify-between text-xs cursor-pointer ${
                            isDark
                              ? 'bg-[#111215] border-[#26272d] hover:border-blue-500/60'
                              : 'bg-gray-50 border-gray-200 hover:border-blue-400'
                          }`}
                        >
                          <div>
                            <span className="font-semibold">{sub.candidateName}</span>{' '}
                            <span className="opacity-65">({sub.candidateReference})</span>
                            <div className="text-[11px] opacity-70">
                              {sub.assessmentTitle} (v{sub.assessmentVersion})
                            </div>
                          </div>
                          <span className="capitalize font-medium">{sub.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {section === 'assessments' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs flex-wrap">
                {(['all', 'draft', 'published', 'paused', 'archived'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setAssessmentTab(tab)}
                    className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer ${
                      assessmentTab === tab
                        ? 'bg-blue-600 text-white font-semibold'
                        : isDark
                          ? 'bg-[#17181c] hover:bg-[#23252d]'
                          : 'bg-white border border-gray-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleOpenNewAssessment}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Assessment</span>
              </button>
            </div>

            {/* Manual Assessment Builder / Editor */}
            {editingAssessment && (
              <div
                className={`rounded-xl border p-5 space-y-4 text-xs ${
                  isDark ? 'bg-[#17181c] border-blue-500/40' : 'bg-white border-blue-300'
                }`}
              >
                <div className="flex items-center justify-between gap-3 border-b border-current/10 pb-3">
                  <div>
                    <h2 className="text-sm font-bold">
                      {editingAssessment.isImmutable
                        ? `New Draft Based on Published v${editingAssessment.version}`
                        : `Configure Assessment (${editingAssessment.id} · v${editingAssessment.version})`}
                    </h2>
                    <p className="text-[11px] opacity-70">
                      Every assessment uses explicitly selected, validated/published questions only.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewAssessmentModal(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-current/20 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview Candidate View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingAssessment(null)}
                      className="p-1 rounded hover:bg-current/10 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="opacity-75">Assessment Title</span>
                    <input
                      value={editingAssessment.title}
                      onChange={(e) =>
                        setEditingAssessment({ ...editingAssessment, title: e.target.value })
                      }
                      placeholder="e.g. Senior React Native Architecture Evaluation"
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="opacity-75">Total Duration (minutes)</span>
                    <input
                      type="number"
                      min={5}
                      value={editingAssessment.durationMinutes}
                      onChange={(e) =>
                        setEditingAssessment({
                          ...editingAssessment,
                          durationMinutes: Number(e.target.value),
                        })
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    />
                  </label>

                  <label className="space-y-1 sm:col-span-3">
                    <span className="opacity-75">Description</span>
                    <textarea
                      rows={2}
                      value={editingAssessment.description}
                      onChange={(e) =>
                        setEditingAssessment({
                          ...editingAssessment,
                          description: e.target.value,
                        })
                      }
                      placeholder="Describe role expectations and assessment scope..."
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="opacity-75">Framework</span>
                    <select
                      value={editingAssessment.framework}
                      onChange={(e) =>
                        setEditingAssessment({
                          ...editingAssessment,
                          framework: e.target.value as Framework,
                        })
                      }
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
                      value={editingAssessment.language}
                      onChange={(e) =>
                        setEditingAssessment({
                          ...editingAssessment,
                          language: e.target.value as Language,
                        })
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    >
                      <option value="typescript">TypeScript</option>
                      <option value="javascript">JavaScript</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="opacity-75">Monitoring &amp; Clipboard Policy</span>
                    <select
                      value={editingAssessment.clipboardPolicy}
                      onChange={(e) => {
                        const cp = e.target.value as ClipboardPolicy;
                        setEditingAssessment({
                          ...editingAssessment,
                          clipboardPolicy: cp,
                          monitoringPolicy:
                            cp === 'strict-question-scoped'
                              ? DEFAULT_STRICT_MONITORING_POLICY
                              : RELAXED_MONITORING_POLICY,
                        });
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    >
                      <option value="strict-question-scoped">
                        Strict (Fullscreen + Scoped Clipboard)
                      </option>
                      <option value="unrestricted">Relaxed (Log Only + Unrestricted)</option>
                    </select>
                  </label>
                </div>

                {/* Question Picker + Order/Weights */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-current/10">
                  <div className="space-y-2">
                    <div className="font-semibold">
                      Available Validated / Published Questions ({eligibleQuestions.length})
                    </div>
                    {eligibleQuestions.length === 0 ? (
                      <div className="p-3 rounded-lg border border-dashed opacity-75">
                        No validated or published questions in your Question Bank yet.{' '}
                        <button
                          type="button"
                          onClick={() => setSection('questions')}
                          className="underline text-blue-400 cursor-pointer"
                        >
                          Author a question first
                        </button>
                        .
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {eligibleQuestions.map((q) => {
                          const selected = editingAssessment.questionIds.includes(q.id);
                          return (
                            <div
                              key={q.id}
                              className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                                isDark
                                  ? 'bg-[#111215] border-[#26272d]'
                                  : 'bg-gray-50 border-gray-200'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {q.title} (v{q.version})
                                </div>
                                <div className="text-[11px] opacity-65">
                                  {q.framework} · {q.language} · {q.points} pts ·{' '}
                                  {q.suggestedDurationMinutes}m
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleQuestionInAssessment(q)}
                                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                  selected
                                    ? 'bg-rose-600/20 text-rose-300'
                                    : 'bg-blue-600 text-white'
                                }`}
                              >
                                {selected ? 'Remove' : '+ Add'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        Selected Sequence ({editingAssessment.assessmentQuestions?.length ?? 0})
                      </span>
                      <span className="font-semibold text-emerald-400">
                        Derived Total Score:{' '}
                        {(editingAssessment.assessmentQuestions ?? []).reduce(
                          (s, item) => s + item.weight,
                          0
                        )}{' '}
                        pts
                      </span>
                    </div>

                    {(editingAssessment.assessmentQuestions ?? []).length === 0 ? (
                      <div className="p-3 rounded-lg border border-dashed opacity-75">
                        Add questions from the left to build this assessment sequence.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {(editingAssessment.assessmentQuestions ?? []).map((item, idx) => {
                          const qMeta = questions.find((q) => q.id === item.questionId);
                          return (
                            <div
                              key={item.questionId}
                              className={`p-2 rounded-lg border space-y-1.5 ${
                                isDark
                                  ? 'bg-[#111215] border-[#26272d]'
                                  : 'bg-gray-50 border-gray-200'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium truncate">
                                  {idx + 1}. {qMeta?.title ?? item.questionId} (v
                                  {item.questionVersion})
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveQuestion(idx, -1)}
                                    className="p-1 rounded hover:bg-current/10 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={
                                      idx ===
                                      (editingAssessment.assessmentQuestions?.length ?? 0) - 1
                                    }
                                    onClick={() => handleMoveQuestion(idx, 1)}
                                    className="p-1 rounded hover:bg-current/10 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => qMeta && handleToggleQuestionInAssessment(qMeta)}
                                    className="p-1 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <label className="flex items-center gap-1.5">
                                  <span className="opacity-70">Weight pts:</span>
                                  <input
                                    type="number"
                                    min={1}
                                    value={item.weight}
                                    onChange={(e) => {
                                      const next = [
                                        ...(editingAssessment.assessmentQuestions ?? []),
                                      ];
                                      next[idx] = { ...item, weight: Number(e.target.value) };
                                      setEditingAssessment({
                                        ...editingAssessment,
                                        assessmentQuestions: next,
                                      });
                                    }}
                                    className={`w-16 px-1.5 py-0.5 rounded border outline-none ${
                                      isDark
                                        ? 'bg-[#17181c] border-[#2e3038]'
                                        : 'bg-white border-gray-300'
                                    }`}
                                  />
                                </label>
                                <label className="flex items-center gap-1.5">
                                  <span className="opacity-70">Minutes:</span>
                                  <input
                                    type="number"
                                    min={1}
                                    value={item.suggestedDurationMinutes}
                                    onChange={(e) => {
                                      const next = [
                                        ...(editingAssessment.assessmentQuestions ?? []),
                                      ];
                                      next[idx] = {
                                        ...item,
                                        suggestedDurationMinutes: Number(e.target.value),
                                      };
                                      setEditingAssessment({
                                        ...editingAssessment,
                                        assessmentQuestions: next,
                                      });
                                    }}
                                    className={`w-16 px-1.5 py-0.5 rounded border outline-none ${
                                      isDark
                                        ? 'bg-[#17181c] border-[#2e3038]'
                                        : 'bg-white border-gray-300'
                                    }`}
                                  />
                                </label>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-2 border-t border-current/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmAssessmentSelection}
                    onChange={(e) => setConfirmAssessmentSelection(e.target.checked)}
                  />
                  <span>
                    I confirm the selected questions, weights, durations, and monitoring rules for
                    immutable publication.
                  </span>
                </label>

                {assessSaveError && <div className="text-rose-400">{assessSaveError}</div>}
                {assessSaveMsg && <div className="text-emerald-400">{assessSaveMsg}</div>}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveAssessment('draft')}
                    className="px-3 py-1.5 rounded-lg border border-current/20 hover:bg-current/10 cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveAssessment('published')}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Publish Assessment</span>
                  </button>
                </div>
              </div>
            )}

            {/* Assessments List */}
            {visibleAssessments.length === 0 ? (
              <div
                className={`rounded-xl border border-dashed p-6 text-center text-xs ${
                  isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                }`}
              >
                No recruiter-authored assessments in this view yet. Click{' '}
                <strong>Create Assessment</strong> above to configure one manually.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleAssessments.map((a) => (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold flex items-center gap-1.5">
                          <span>{a.title}</span>
                          {a.isImmutable && <Lock className="w-3.5 h-3.5 text-emerald-400" />}
                        </div>
                        <div className="text-[11px] opacity-65">
                          v{a.version} · {a.framework} · {a.language} · {a.durationMinutes} min ·{' '}
                          {a.totalScore ?? 0} pts
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                          a.status === 'published'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : a.status === 'paused'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-zinc-500/20 text-zinc-300'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>

                    <p className="text-xs opacity-80">{a.description}</p>

                    <div className="text-[11px] opacity-70">
                      Questions: {a.questionIds.length} · Clipboard: {a.clipboardPolicy}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-current/10 text-xs flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleEditAssessment(a)}
                        className="px-2.5 py-1 rounded border border-current/20 hover:bg-current/10 cursor-pointer"
                      >
                        {a.isImmutable ? 'Create Next Version' : 'Edit Draft'}
                      </button>
                      {a.status === 'published' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setInviteTargetAssessmentId(a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600/20 text-blue-300 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>Invite Candidate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void platformClient
                                .updateAssessmentStatus(a.id, 'paused')
                                .then(refreshData)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600/20 text-amber-300 cursor-pointer"
                          >
                            <Pause className="w-3 h-3" />
                            <span>Pause</span>
                          </button>
                        </>
                      )}
                      {a.status !== 'archived' && (
                        <button
                          type="button"
                          onClick={() =>
                            void platformClient
                              .updateAssessmentStatus(a.id, 'archived')
                              .then(refreshData)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600/15 text-rose-300 cursor-pointer"
                        >
                          <Archive className="w-3 h-3" />
                          <span>Archive</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Local Candidate Invitations List */}
            {invitations.length > 0 && (
              <div
                className={`rounded-xl border p-4 space-y-2 text-xs ${
                  isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
                }`}
              >
                <div className="font-bold">
                  Recorded Candidate Invitations ({invitations.length})
                </div>
                {invitations.slice(0, 8).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between border-b border-current/5 pb-1.5"
                  >
                    <span>
                      <strong>{inv.candidateName}</strong> ({inv.candidateEmail})
                    </span>
                    <span className="font-mono opacity-75">
                      {inv.code} · v{inv.assessmentVersion}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'candidates' && !selectedDetail && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 opacity-50" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search candidate name, reference, or assessment..."
                  className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs outline-none ${
                    isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                  }`}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs outline-none ${
                  isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                }`}
              >
                <option value="">All Statuses</option>
                <option value="submitted">Submitted (Completed)</option>
                <option value="in-progress">In Progress (Active)</option>
                <option value="invalidated">Invalidated</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div
              className={`rounded-xl border overflow-x-auto ${
                isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
              }`}
            >
              <table className="w-full text-xs text-left">
                <thead className="border-b border-current/10 opacity-70">
                  <tr>
                    <th className="p-3">Candidate</th>
                    <th className="p-3">Assessment</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3">Monitoring</th>
                    <th className="p-3">Evaluation</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center opacity-60">
                        No candidate submissions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    candidates.map((c) => (
                      <tr
                        key={c.sessionId}
                        onClick={() => void handleInspectCandidate(c.sessionId)}
                        className="border-b border-current/5 hover:bg-current/5 cursor-pointer"
                      >
                        <td className="p-3">
                          <div className="font-semibold">{c.candidateName}</div>
                          <div className="text-[11px] opacity-65 font-mono">
                            {c.candidateReference}
                          </div>
                        </td>
                        <td className="p-3">
                          {c.assessmentTitle} (v{c.assessmentVersion})
                        </td>
                        <td className="p-3 capitalize">{c.status}</td>
                        <td className="p-3">{c.timeConsumedMinutes} min</td>
                        <td className="p-3">
                          {c.monitoringStatus === 'clean' ? (
                            <span className="text-emerald-400">Clean</span>
                          ) : (
                            <span className="text-amber-400">
                              {c.monitoringStatus} ({c.violationCount})
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          {c.reviewStatus === 'completed' && c.totalWeightedScore !== undefined ? (
                            <span className="text-emerald-400 font-semibold">
                              {c.totalWeightedScore}% · {c.recommendation}
                            </span>
                          ) : (
                            <span className="capitalize opacity-75">{c.reviewStatus}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {totalCandidates > 10 && (
              <div className="flex justify-end gap-2 text-xs">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1 rounded border border-current/20 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * 10 >= totalCandidates}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 rounded border border-current/20 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}

        {section === 'candidates' && selectedDetail && (
          <div className="space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="inline-flex items-center gap-1.5 text-xs opacity-75 hover:opacity-100 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Submissions</span>
              </button>

              <button
                type="button"
                onClick={handleExportReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Evidence &amp; Evaluation (.json)</span>
              </button>
            </div>

            {/* Immutable Submission Header & Monitoring Log */}
            <div
              className={`rounded-xl border p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs ${
                isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
              }`}
            >
              <div className="space-y-1">
                <h2 className="text-base font-bold">
                  {selectedDetail.summary.candidateName} (
                  {selectedDetail.summary.candidateReference})
                </h2>
                <p className="opacity-75">
                  {selectedDetail.summary.assessmentTitle} · Assessment v
                  {selectedDetail.summary.assessmentVersion}
                </p>
                {selectedDetail.submission && (
                  <p className="opacity-75 font-mono text-[11px]">
                    Immutable Snapshot: {selectedDetail.submission.submissionReference} ·{' '}
                    {new Date(selectedDetail.submission.submittedAt).toLocaleString()}
                  </p>
                )}
                <p className="opacity-75">
                  Status: <strong className="capitalize">{selectedDetail.summary.status}</strong> ·{' '}
                  Duration: {selectedDetail.summary.timeConsumedMinutes}m
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>
                    Monitoring Events ({selectedDetail.monitoringEvents.length}) · Clipboard Events
                    ({selectedDetail.clipboardEvents.length})
                  </span>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[11px] opacity-85">
                  {selectedDetail.monitoringEvents.map((ev) => (
                    <div key={ev.id}>
                      [{new Date(ev.occurredAt).toLocaleTimeString()}] {ev.eventType} →{' '}
                      {ev.actionApplied} ({ev.details})
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Submitted Source Code & Objective Automated Checks */}
            <div className="space-y-3">
              {selectedDetail.questions.map((q) => (
                <div
                  key={q.questionId}
                  className={`rounded-xl border p-4 space-y-3 text-xs ${
                    isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
                  }`}
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="font-bold">{q.title}</span>{' '}
                      <span className="opacity-65 font-mono">
                        ({q.questionId} · v{q.questionVersion})
                      </span>
                    </div>
                    <span className="capitalize opacity-70">
                      {q.completionStatus} · {q.timeSpentSeconds}s
                    </span>
                  </div>

                  {/* Automated Evaluation (Objective Facts Only) */}
                  <div
                    className={`rounded-lg border p-3 space-y-1.5 ${
                      isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <div className="font-semibold">
                      Objective Automated Observations (Candidate Code Only)
                    </div>
                    <div className="flex flex-wrap gap-4 text-[11px]">
                      <span>
                        Compiler Errors: <strong>{q.automatedSummary.compilerErrorCount}</strong>
                      </span>
                      <span>
                        Syntax Errors: <strong>{q.automatedSummary.syntaxErrorCount}</strong>
                      </span>
                      <span>
                        Tests:{' '}
                        {q.automatedSummary.testsExecuted ? (
                          <strong>
                            {q.automatedSummary.testsPassedCount}/
                            {q.automatedSummary.testsExecutedCount} passed
                          </strong>
                        ) : (
                          <span className="opacity-75">
                            Not executed in candidate session (no fabricated results)
                          </span>
                        )}
                      </span>
                    </div>
                    {q.automatedSummary.failingTests.map((ft, i) => (
                      <div key={i} className="text-[11px] text-rose-400 font-mono">
                        FAIL [{ft.filePath}] {ft.name}: {ft.error}
                      </div>
                    ))}
                  </div>

                  {q.selectedOptionId && (
                    <div>
                      Selected Option: <code>{q.selectedOptionId}</code>
                    </div>
                  )}
                  {q.approachExplanation && (
                    <div className="opacity-85">
                      <strong>Candidate Approach Notes:</strong> {q.approachExplanation}
                    </div>
                  )}

                  {Object.entries(q.files).map(([fPath, code]) => (
                    <details key={fPath} open>
                      <summary className="cursor-pointer font-mono opacity-85">{fPath}</summary>
                      <pre
                        className={`mt-1.5 p-3 rounded-lg border font-mono text-[11px] overflow-x-auto ${
                          isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        {code}
                      </pre>
                    </details>
                  ))}
                </div>
              ))}
            </div>

            {/* Traceable Criterion Scoring & Human Engineering Judgement */}
            <div
              className={`rounded-xl border p-5 space-y-4 text-xs ${
                isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  Candidate-Code Criterion Evaluation &amp; Human Judgement
                </h3>
                <div className="text-sm font-bold text-emerald-400">
                  Calculated Total: {normalizedScore}%
                </div>
              </div>

              <div className="space-y-3">
                {criterionScores.map((crit, idx) => (
                  <div
                    key={`${crit.questionId}-${crit.criterionId}`}
                    className={`rounded-lg border p-3 space-y-2 ${
                      isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-semibold">
                        {crit.criterionName} ({crit.weight}% weight)
                      </span>
                      <span className="text-[11px] opacity-70 capitalize">
                        Source: {crit.evaluationSource}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <label className="space-y-1">
                        <span className="opacity-70">Score (0-100%)</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={crit.scorePercent}
                          onChange={(e) => {
                            const next = [...criterionScores];
                            next[idx] = { ...crit, scorePercent: Number(e.target.value) };
                            setCriterionScores(next);
                          }}
                          className={`w-full px-2 py-1 rounded border outline-none ${
                            isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                          }`}
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="opacity-70">Evidence Type</span>
                        <select
                          value={crit.evidenceType}
                          onChange={(e) => {
                            const next = [...criterionScores];
                            next[idx] = {
                              ...crit,
                              evidenceType: e.target.value as CriterionScoreRecord['evidenceType'],
                            };
                            setCriterionScores(next);
                          }}
                          className={`w-full px-2 py-1 rounded border outline-none ${
                            isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                          }`}
                        >
                          <option value="source-code">Submitted Source Code</option>
                          <option value="test-result">Test Execution Result</option>
                          <option value="compiler-diagnostic">Compiler Diagnostic</option>
                          <option value="runtime-behavior">Runtime Behaviour</option>
                          <option value="reviewer-observation">Reviewer Observation</option>
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="opacity-70">Evidence Reference (Required)</span>
                        <input
                          value={crit.evidenceReference}
                          onChange={(e) => {
                            const next = [...criterionScores];
                            next[idx] = { ...crit, evidenceReference: e.target.value };
                            setCriterionScores(next);
                          }}
                          placeholder="e.g. /App.tsx#L12-L38 or App.test.tsx failing test"
                          className={`w-full px-2 py-1 rounded border outline-none ${
                            isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                          }`}
                        />
                      </label>
                    </div>
                    <input
                      value={crit.justification}
                      onChange={(e) => {
                        const next = [...criterionScores];
                        next[idx] = { ...crit, justification: e.target.value };
                        setCriterionScores(next);
                      }}
                      placeholder="Explain why candidate received this score (never penalize valid alternative approaches)..."
                      className={`w-full px-2 py-1 rounded border outline-none ${
                        isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-300'
                      }`}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-current/10">
                {(
                  [
                    ['architecture', 'Architecture & Component Structure'],
                    ['readability', 'Readability & Clarity'],
                    ['maintainability', 'Maintainability'],
                    ['problemSolvingApproach', 'Problem-Solving Approach'],
                    [
                      'tradeoffsAndAlternativeApproaches',
                      'Trade-offs & Alternative Valid Approaches',
                    ],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="space-y-1">
                    <span className="opacity-75">{label}</span>
                    <textarea
                      rows={2}
                      value={humanNotes[field]}
                      onChange={(e) => setHumanNotes({ ...humanNotes, [field]: e.target.value })}
                      className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                        isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                      }`}
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="opacity-75">Overall Recommendation</span>
                  <select
                    value={recommendation}
                    onChange={(e) =>
                      setRecommendation(
                        e.target.value as 'Strong Hire' | 'Hire' | 'Needs Review' | 'No Hire'
                      )
                    }
                    className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                      isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                    }`}
                  >
                    <option value="Strong Hire">Strong Hire</option>
                    <option value="Hire">Hire</option>
                    <option value="Needs Review">Needs Review</option>
                    <option value="No Hire">No Hire</option>
                  </select>
                </label>

                <label className="space-y-1 md:col-span-2">
                  <span className="opacity-75">Add Reviewer Note</span>
                  <textarea
                    rows={2}
                    value={reviewerNoteInput}
                    onChange={(e) => setReviewerNoteInput(e.target.value)}
                    placeholder="Record summary note with evidence reference..."
                    className={`w-full px-2.5 py-1.5 rounded-lg border outline-none ${
                      isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                    }`}
                  />
                </label>
              </div>

              {evalErrorMsg && <div className="text-rose-400">{evalErrorMsg}</div>}
              {evalSavedMsg && (
                <div className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{evalSavedMsg}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleSaveEvaluation()}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                >
                  Save Evidence Evaluation
                </button>
              </div>
            </div>
          </div>
        )}

        {section === 'questions' && (
          <QuestionAuthoringPanel
            questions={questions}
            isDark={isDark}
            onSaveQuestion={async (q) => {
              await platformClient.saveQuestion(q);
              await refreshData();
            }}
          />
        )}
      </main>

      {/* Invite Candidate Modal */}
      {inviteTargetAssessmentId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-xl border p-5 space-y-3 text-xs ${
              isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Invite Candidate to Assessment</h3>
              <button
                type="button"
                onClick={() => setInviteTargetAssessmentId(null)}
                className="p-1 rounded hover:bg-current/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="opacity-75">Candidate Name</span>
              <input
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              />
            </label>
            <label className="block space-y-1">
              <span className="opacity-75">Candidate Email</span>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className={`w-full px-2.5 py-1.5 rounded border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInviteTargetAssessmentId(null)}
                className="px-3 py-1.5 rounded border border-current/20 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!inviteName.trim() || !inviteEmail.trim()) return;
                  void platformClient
                    .createInvitation(inviteTargetAssessmentId, inviteName, inviteEmail)
                    .then(async () => {
                      setInviteName('');
                      setInviteEmail('');
                      setInviteTargetAssessmentId(null);
                      await refreshData();
                    });
                }}
                className="px-3.5 py-1.5 rounded font-semibold bg-blue-600 text-white cursor-pointer"
              >
                Create Invitation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assessment Candidate Experience Preview Modal */}
      {previewAssessmentModal && editingAssessment && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border p-5 space-y-3 text-xs ${
              isDark ? 'bg-[#17181c] border-[#2e3038]' : 'bg-white border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-2">
              <h3 className="font-bold text-sm">Candidate Assessment Preview</h3>
              <button
                type="button"
                onClick={() => setPreviewAssessmentModal(false)}
                className="p-1 rounded hover:bg-current/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="font-bold text-base">
              {editingAssessment.title || 'Untitled Assessment'}
            </div>
            <p className="opacity-80">{editingAssessment.description}</p>
            <div className="opacity-70">
              {editingAssessment.durationMinutes} min · {editingAssessment.framework} ·{' '}
              {editingAssessment.language} · Clipboard: {editingAssessment.clipboardPolicy}
            </div>
            <div className="space-y-1.5 pt-2">
              {(editingAssessment.assessmentQuestions ?? []).map((item, idx) => {
                const qMeta = questions.find((q) => q.id === item.questionId);
                return (
                  <div
                    key={item.questionId}
                    className="p-2 rounded border border-current/15 flex justify-between"
                  >
                    <span>
                      {idx + 1}. {qMeta?.title ?? item.questionId}
                    </span>
                    <span className="opacity-70">
                      {item.weight} pts · {item.suggestedDurationMinutes}m
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
