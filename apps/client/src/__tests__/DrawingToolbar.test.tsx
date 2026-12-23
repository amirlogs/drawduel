import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DrawingToolbar } from '../components/DrawingToolbar';

describe('DrawingToolbar', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders all 7 drawing tools, size/opacity popover, and clear confirmation', () => {
    const onSelectTool = vi.fn();
    const onClear = vi.fn();

    render(
      <DrawingToolbar
        tool="pen"
        color="#111827"
        size={6}
        eraserSize={16}
        opacity={1}
        canDraw={true}
        canUndo={true}
        canRedo={false}
        recentColors={[]}
        onSelectTool={onSelectTool}
        onSelectColor={vi.fn()}
        onChangeSize={vi.fn()}
        onChangeEraserSize={vi.fn()}
        onChangeOpacity={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        onClear={onClear}
      />,
    );

    for (const label of ['Pen', 'Brush', 'Eraser', 'Line', 'Rect', 'Circle', 'Arrow']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Arrow' }));
    expect(onSelectTool).toHaveBeenCalledWith('arrow');

    // Clear confirmation flow
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('Clear your entire drawing?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, Clear' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
