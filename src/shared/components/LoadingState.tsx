interface LoadingStateProps {
  message?: string;
  isDark?: boolean;
}

/**
 * Consistent loading indicator for route and async repository transitions.
 */
export function LoadingState({
  message = 'Loading workspace...',
  isDark = true,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      className={`p-8 flex items-center justify-center text-xs ${
        isDark ? 'text-[#a1a1aa]' : 'text-gray-600'
      }`}
    >
      <span className="inline-block w-3.5 h-3.5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mr-2" />
      <span>{message}</span>
    </div>
  );
}
