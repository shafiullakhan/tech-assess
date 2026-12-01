import { Framework, InstalledPackageMap, Language } from '../../../core/types/common';

/**
 * Supported assessment and practice question categories.
 */
export type QuestionType =
  | 'attention-detail'
  | 'react-component'
  | 'hooks-state'
  | 'api-integration'
  | 'pagination-infinite-scroll'
  | 'list-performance'
  | 'form-validation'
  | 'typescript-modelling'
  | 'component-architecture'
  | 'react-native-web';

/**
 * High-level assessment section identifier.
 */
export type AssessmentPartId = 'part-1' | 'part-2';

/**
 * Defines comparison snippets and selectable choices for an Attention to Detail question.
 */
export interface AttentionDetailComparison {
  referenceLabel: string;
  referenceSnippet: string;
  candidateLabel: string;
  candidateSnippet: string;
  options: Array<{
    id: string;
    label: string;
  }>;
}

/**
 * Optional browser preview settings for a coding question.
 */
export interface PreviewConfiguration {
  enabled: boolean;
  defaultDeviceFrame: 'mobile' | 'desktop';
  notes?: string;
}

/**
 * Data-driven definition for a single assessment or practice question.
 */
export interface QuestionDefinition {
  id: string;
  partId: AssessmentPartId;
  order: number;
  title: string;
  description: string;
  instructions: string[];
  questionType: QuestionType;
  framework: Framework;
  language: Language;
  suggestedDurationMinutes: number;
  starterFiles: Record<string, string>;
  entryFile: string;
  dependencies: InstalledPackageMap;
  testFiles: Record<string, string>;
  completionCriteria: string[];
  previewConfig?: PreviewConfiguration;
  attentionComparison?: AttentionDetailComparison;
  requiresApproachExplanation?: boolean;
}
