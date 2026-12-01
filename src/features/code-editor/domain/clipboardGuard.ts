import { ClipboardEventRecord } from '../../../core/api/platformContracts';

export interface ClipboardBufferEntry {
  questionId: string;
  text: string;
  copiedAt: number;
}

export type ClipboardPasteCheckResult =
  | {
      allowed: true;
      text: string;
      actionType: 'internal-paste';
    }
  | {
      allowed: false;
      reason: string;
      actionType: Extract<
        ClipboardEventRecord['actionType'],
        'external-paste-blocked' | 'cross-question-paste-blocked'
      >;
      sourceQuestionId?: string;
    };

/**
 * Question-scoped internal clipboard controller for strict assessment mode.
 * Prevents copying code to the OS clipboard, blocks external paste, and rejects
 * cross-question paste attempts by clearing/scoping buffers per questionId.
 */
export class QuestionClipboardManager {
  private buffer: ClipboardBufferEntry | null = null;
  private lastSourceQuestionId: string | null = null;

  copy(questionId: string, selectedText: string, now = Date.now()): void {
    this.buffer = {
      questionId,
      text: selectedText,
      copiedAt: now,
    };
    this.lastSourceQuestionId = questionId;
  }

  /**
   * Clears active clipboard data when navigating between questions so text
   * copied in one question cannot be pasted into another.
   */
  onQuestionSwitch(): void {
    this.buffer = null;
  }

  checkPaste(targetQuestionId: string, externalClipboardText?: string): ClipboardPasteCheckResult {
    if (!this.buffer) {
      if (this.lastSourceQuestionId && this.lastSourceQuestionId !== targetQuestionId) {
        return {
          allowed: false,
          reason: 'Cross-question clipboard transfer is prohibited in assessment mode.',
          actionType: 'cross-question-paste-blocked',
          sourceQuestionId: this.lastSourceQuestionId,
        };
      }
      return {
        allowed: false,
        reason: 'External clipboard paste is blocked in assessment mode.',
        actionType: 'external-paste-blocked',
      };
    }

    if (this.buffer.questionId !== targetQuestionId) {
      return {
        allowed: false,
        reason: 'Cross-question clipboard transfer is prohibited in assessment mode.',
        actionType: 'cross-question-paste-blocked',
        sourceQuestionId: this.buffer.questionId,
      };
    }

    // If OS clipboard carries external text different from the question's internal buffer, block it.
    if (
      externalClipboardText !== undefined &&
      externalClipboardText.length > 0 &&
      externalClipboardText !== this.buffer.text
    ) {
      return {
        allowed: false,
        reason: 'External clipboard paste is blocked in assessment mode.',
        actionType: 'external-paste-blocked',
      };
    }

    return {
      allowed: true,
      text: this.buffer.text,
      actionType: 'internal-paste',
    };
  }

  reset(): void {
    this.buffer = null;
    this.lastSourceQuestionId = null;
  }
}
