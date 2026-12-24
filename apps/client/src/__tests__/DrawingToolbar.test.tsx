import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DrawingToolbar } from '../components/DrawingToolbar';

describe('DrawingToolbar', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders all 7 drawing tools, dismissible size/opacity popover, and clear confirmation', () => {
    const onSelectTool = vi.fn();
    const onChangeSize = vi.fn();
    const onClear = vi.fn();

    render(
      <div>
        <div data-testid="outside">Outside</div>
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
          onChangeSize={onChangeSize}
          onChangeEraserSize={vi.fn()}
          onChangeOpacity={vi.fn()}
          onUndo={vi.fn()}
          onRedo={vi.fn()}
          onClear={onClear}
        />
      </div>,
    );

    for (const label of ['Pen', 'Brush', 'Eraser', 'Line', 'Rect', 'Circle', 'Arrow']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Arrow' }));
    expect(onSelectTool).toHaveBeenCalledWith('arrow');

    // Open size/opacity popover and close with X button without changing size
    fireEvent.click(screen.getByTitle('Adjust stroke size and opacity'));
    expect(screen.getByText('Stroke Size')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    expect(screen.queryByText('Stroke Size')).not.toBeInTheDocument();
    expect(onChangeSize).not.toHaveBeenCalled();

    // Open again and dismiss by clicking outside
    fireEvent.click(screen.getByTitle('Adjust stroke size and opacity'));
    expect(screen.getByText('Stroke Size')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByTestId('outside'));
    expect(screen.queryByText('Stroke Size')).not.toBeInTheDocument();

    // Clear confirmation flow
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('Clear your entire drawing?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, Clear' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
