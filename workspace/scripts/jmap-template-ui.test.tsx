import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TemplatePicker } from '@/components/templates/template-picker';
import { useTemplateStore } from '@/stores/template-store';
import type { EmailTemplate } from '@/lib/template-types';

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => ({ primaryIdentity: { name: 'Synthetic Sender', email: 'sender@example.test' } }),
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

  it('persists saved templates in browser localStorage across store rehydration', async () => {
    const template = useTemplateStore.getState().addTemplate(sampleTemplate());
    expect(localStorage.getItem('template-storage')).toContain(template.id);

    useTemplateStore.setState({ templates: [], recentTemplateIds: [] });
    await useTemplateStore.persist.rehydrate();

    expect(useTemplateStore.getState().templates).toHaveLength(1);
    expect(useTemplateStore.getState().templates[0]).toMatchObject({
      name: 'Synthetic welcome',
      subject: 'Welcome {{recipient_name}}',
      body: 'Hello {{recipient_name}}, this is a saved template.',
    });
  });
});
