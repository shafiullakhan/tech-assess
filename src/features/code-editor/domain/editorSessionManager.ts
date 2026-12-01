import { QuestionSession } from '../../assessment/domain/entities';

/**
 * Pure manager for per-question independent editor documents.
 * Isolates file edits to a single QuestionSession so switching questions never mutates another question's files.
 */
export const EditorSessionManager = {
  getFiles(questionSession: QuestionSession | undefined): Record<string, string> {
    return questionSession?.files ?? {};
  },

  getActiveFile(questionSession: QuestionSession | undefined): string {
    if (!questionSession) return '';
    if (questionSession.files[questionSession.activeFile] !== undefined) {
      return questionSession.activeFile;
    }
    return Object.keys(questionSession.files)[0] ?? '';
  },

  updateFile(
    questionSession: QuestionSession,
    filePath: string,
    content: string,
    now = Date.now()
  ): QuestionSession {
    return {
      ...questionSession,
      files: {
        ...questionSession.files,
        [filePath]: content,
      },
      isModified: true,
      lastSavedAt: now,
    };
  },

  selectFile(questionSession: QuestionSession, filePath: string): QuestionSession {
    if (questionSession.files[filePath] === undefined) return questionSession;
    return {
      ...questionSession,
      activeFile: filePath,
    };
  },

  createFile(
    questionSession: QuestionSession,
    rawPath: string,
    content = '',
    now = Date.now()
  ): QuestionSession {
    const normalized = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    if (questionSession.files[normalized] !== undefined) {
      return { ...questionSession, activeFile: normalized };
    }
    return {
      ...questionSession,
      files: {
        ...questionSession.files,
        [normalized]: content,
      },
      activeFile: normalized,
      isModified: true,
      lastSavedAt: now,
    };
  },
};
