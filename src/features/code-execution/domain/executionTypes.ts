export type ExecutionStatus =
  | 'idle'
  | 'compiling'
  | 'running'
  | 'success'
  | 'compilation-error'
  | 'dependency-error'
  | 'runtime-error'
  | 'timeout';

export type ExecutionErrorCategory = 'compilation' | 'dependency' | 'runtime' | 'timeout' | 'none';

export interface ExecutionErrorInfo {
  category: ExecutionErrorCategory;
  message: string;
  filePath?: string;
  line?: number;
}
