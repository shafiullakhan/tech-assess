interface ResizeHandleProps {
  direction: 'vertical' | 'horizontal';
  onResize: (delta: number) => void;
  isDark: boolean;
}

export function ResizeHandle({ direction, onResize, isDark }: ResizeHandleProps) {
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    let last = direction === 'vertical' ? e.clientX : e.clientY;

    const onMove = (ev: MouseEvent) => {
      const current = direction === 'vertical' ? ev.clientX : ev.clientY;
      const delta = current - last;
      last = current;
      if (delta !== 0) {
        onResize(delta);
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = direction === 'vertical' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      role="separator"
      aria-orientation={direction}
      onMouseDown={handleMouseDown}
      className={
        direction === 'vertical'
          ? `w-1 shrink-0 cursor-col-resize transition-colors ${
              isDark ? 'hover:bg-blue-500/70' : 'hover:bg-blue-500/60'
            }`
          : `h-1 shrink-0 cursor-row-resize transition-colors ${
              isDark ? 'hover:bg-blue-500/70' : 'hover:bg-blue-500/60'
            }`
      }
    />
  );
}
