import React, { useEffect, useState } from 'react';
import '@/app/globals.css';
import { createRoot } from 'react-dom/client';
import { NextIntlClientProvider } from 'next-intl';
import { TemplatePicker } from '@/components/templates/template-picker';
import { useTemplateStore } from '@/stores/template-store';
import { substitutePlaceholders } from '@/lib/template-utils';

const messages = {
  templates: {
    picker_title: 'Choose a template',
    search_placeholder: 'Search templates',
    no_templates: 'No templates',
    no_results: 'No results',
    section_favorites: 'Favorites',
    section_recent: 'Recent',
    section_uncategorized: 'Templates',
    fill_placeholders: 'Fill placeholders',
    enter_value: 'Enter a value',
    preview: 'Preview',
    insert_raw: 'Insert without filling',
    insert_with_values: 'Insert with values',
    placeholders: { recipient_name: 'Recipient name', company: 'Company', sender_name: 'Sender name', date: 'Date', day_of_week: 'Day of week' }
  }
};

function Harness() {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [selection, setSelection] = useState<Record<string,string> | null>(null);
  const templates = useTemplateStore(s => s.templates);
  useEffect(() => {
    if (!useTemplateStore.getState().templates.length) {
      useTemplateStore.getState().addTemplate({
        name: 'Browser placeholder template',
        subject: 'Hello {{recipient_name}}',
        body: 'Dear {{recipient_name}}, your {{company}} update is ready. Sent by {{sender_name}}.',
        category: '',
        isFavorite: false
      });
    }
  }, []);
  const choose = (template: any, values: Record<string,string>) => {
    setSubject(substitutePlaceholders(template.subject, values));
    setBody(substitutePlaceholders(template.body, values));
    setSelection(values);
    setOpen(false);
  };
  return <main style={{fontFamily:'Arial',padding:24,maxWidth:760,margin:'auto'}}>
    <h1>Template browser verification harness</h1>
    <p>Reference components mounted in Chromium; no JMAP server or external mail service is connected.</p>
    <div data-testid="template-count">Saved templates: {templates.length}</div>
    <button onClick={() => setOpen(true)}>Open template picker</button>
    <section style={{marginTop:24}}>
      <label>Subject<input aria-label="Composed subject" data-testid="subject" value={subject} onChange={e=>setSubject(e.target.value)} /></label>
      <label>Body<textarea aria-label="Composed body" data-testid="body" value={body} onChange={e=>setBody(e.target.value)} /></label>
      <pre data-testid="selection-values">{JSON.stringify(selection)}</pre>
    </section>
    <TemplatePicker isOpen={open} onClose={()=>setOpen(false)} onSelect={choose} />
  </main>;
}

createRoot(document.getElementById('root')!).render(
  <NextIntlClientProvider locale="en" messages={messages}>
    <Harness />
  </NextIntlClientProvider>
);
