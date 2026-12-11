import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TemplatePicker } from '@/components/templates/template-picker';
import { EmailComposer } from '@/components/email/email-composer';
import { TemplateManagerModal } from '@/components/templates/template-manager-modal';
import { within } from '@testing-library/react';
import { useTemplateStore } from '@/stores/template-store';
import type { EmailTemplate } from '@/lib/template-types';

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => ({
    primaryIdentity: { id: 'synthetic-identity', name: 'Synthetic Sender', email: 'sender@example.test' },
    identities: [],
    client: {
      uploadBlob: vi.fn(),
      createDraft: vi.fn().mockResolvedValue('synthetic-draft'),
    },
  }),
}));

vi.mock('@/stores/contact-store', () => ({
  useContactStore: (selector: (state: { getAutocomplete: () => never[] }) => unknown) =>
    selector({ getAutocomplete: () => [] }),
}));

vi.mock('@/stores/identity-store', () => ({
  useIdentityStore: () => ({ identitiesByAccount: {}, primaryAccountId: null }),
}));

const sampleTemplate = (): Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt'> => ({
  name: 'Synthetic welcome',
  subject: 'Welcome {{recipient_name}}',
  body: 'Hello {{recipient_name}}, this is a saved template.',
  category: 'Personal',
  isFavorite: false,
});

describe('JMAP Webmail template picker UI', () => {
  beforeEach(async () => {
    await useTemplateStore.persist.clearStorage();
    useTemplateStore.setState({ templates: [], recentTemplateIds: [] });
  });

  it('selects a saved template and asks for placeholder values before insertion', async () => {
    const template = useTemplateStore.getState().addTemplate(sampleTemplate());
    const onSelect = vi.fn();
    render(<TemplatePicker isOpen onClose={vi.fn()} onSelect={onSelect} />);

    fireEvent.click(screen.getByRole('button', { name: /Synthetic welcome/ }));
    expect(await screen.findByRole('dialog', { name: 'fill_placeholders' })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('enter_value'), {
      target: { value: 'Amina' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'insert_with_values' }));

    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
    expect(onSelect).toHaveBeenCalledWith(template, { recipient_name: 'Amina' });
    expect(useTemplateStore.getState().recentTemplateIds).toEqual([template.id]);
  });

  it('inserts a template without placeholders directly', async () => {
    const template = useTemplateStore.getState().addTemplate({
      ...sampleTemplate(),
      subject: 'A fixed subject',
      body: 'A fixed body.',
    });
    const onSelect = vi.fn();
    render(<TemplatePicker isOpen onClose={vi.fn()} onSelect={onSelect} />);

    fireEvent.click(screen.getByRole('button', { name: /Synthetic welcome/ }));

    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(template, {}));
  });


  it('applies a selected template to the real composer and keeps the saved template unchanged when edited', async () => {
    const template = useTemplateStore.getState().addTemplate(sampleTemplate());
    render(<EmailComposer onSend={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'use_template' }));
    fireEvent.click(await screen.findByRole('button', { name: /Synthetic welcome/ }));
    fireEvent.change(await screen.findByPlaceholderText('enter_value'), {
      target: { value: 'Amina' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'insert_with_values' }));

    const subject = await screen.findByPlaceholderText('subject_placeholder');
    const body = await screen.findByPlaceholderText('body_placeholder');
    expect(subject).toHaveValue('Welcome Amina');
    expect(body).toHaveValue('Hello Amina, this is a saved template.');

    fireEvent.change(subject, { target: { value: 'Edited for this message' } });
    expect(subject).toHaveValue('Edited for this message');
    expect(useTemplateStore.getState().templates.find((item) => item.id === template.id)).toMatchObject({
      subject: 'Welcome {{recipient_name}}',
      body: 'Hello {{recipient_name}}, this is a saved template.',
    });
  });


  it('creates, edits, and deletes a named subject/body template through the manager UI', async () => {
    render(<TemplateManagerModal isOpen onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'add' }));

    fireEvent.change(screen.getByPlaceholderText('name_placeholder'), {
      target: { value: 'Synthetic manager template' },
    });
    fireEvent.change(screen.getByPlaceholderText('subject_placeholder'), {
      target: { value: 'Original subject' },
    });
    fireEvent.change(screen.getByPlaceholderText('body_placeholder'), {
      target: { value: 'Original body' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => expect(useTemplateStore.getState().templates).toHaveLength(1));
    let saved = useTemplateStore.getState().templates[0];
    expect(saved).toMatchObject({
      name: 'Synthetic manager template',
      subject: 'Original subject',
      body: 'Original body',
    });

    const row = screen.getByText('Synthetic manager template').closest('div.flex.items-center.gap-3');
    expect(row).not.toBeNull();
    fireEvent.click(within(row as HTMLElement).getAllByRole('button')[1]);
    fireEvent.change(screen.getByPlaceholderText('subject_placeholder'), {
      target: { value: 'Updated subject' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'update' }));

    await waitFor(() => expect(useTemplateStore.getState().templates[0].subject).toBe('Updated subject'));
    saved = useTemplateStore.getState().templates[0];
    expect(saved.body).toBe('Original body');

    const updatedRow = screen.getByText('Synthetic manager template').closest('div.flex.items-center.gap-3');
    fireEvent.click(within(updatedRow as HTMLElement).getAllByRole('button')[3]);
    fireEvent.click(screen.getByRole('button', { name: 'confirm_delete' }));
    await waitFor(() => expect(useTemplateStore.getState().templates).toHaveLength(0));
  });

  it('persists saved templates in browser localStorage across store rehydration', async () => {
    const template = useTemplateStore.getState().addTemplate(sampleTemplate());
    const persistedSnapshot = localStorage.getItem('template-storage');
    expect(persistedSnapshot).toContain(template.id);

    // Simulate a fresh page load: clear in-memory state, then restore the
    // persisted browser storage snapshot before Zustand rehydrates.
    useTemplateStore.setState({ templates: [], recentTemplateIds: [] });
    localStorage.setItem('template-storage', persistedSnapshot!);
    await useTemplateStore.persist.rehydrate();

    expect(useTemplateStore.getState().templates).toHaveLength(1);
    expect(useTemplateStore.getState().templates[0]).toMatchObject({
      name: 'Synthetic welcome',
      subject: 'Welcome {{recipient_name}}',
      body: 'Hello {{recipient_name}}, this is a saved template.',
    });
  });
});
