// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import DeleteButton from '@/app/admin/components/delete-button';

beforeAll(() => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(cleanup);

const permanently = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Delete permanently' });

test('nothing is deleted before the owner confirms', () => {
  const onDelete = vi.fn();
  render(<DeleteButton kind="post" title="Hello" consequence="will disappear." onDelete={onDelete} />);
  fireEvent.click(screen.getByText('Delete post'));
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(onDelete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Delete post'));
  fireEvent.click(permanently());
  expect(onDelete).toHaveBeenCalledOnce();
});

test('an item with other content needs its title, and Enter does not submit the editor around it', () => {
  const onDelete = vi.fn();
  const onSubmit = vi.fn();
  render(
    <form onSubmit={onSubmit}>
      <DeleteButton kind="project" title="Rover" consequence="goes away." typeTitle onDelete={onDelete} />
    </form>,
  );
  fireEvent.click(screen.getByText('Delete project'));
  const input = screen.getByLabelText('Type the title to confirm');
  fireEvent.change(input, { target: { value: 'Rove' } });
  expect(permanently().disabled).toBe(true);
  expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);
  expect(onDelete).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'Rover' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onDelete).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();
});
