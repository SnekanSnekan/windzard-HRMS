import { useState, type ReactNode } from 'react';
import { Icon } from '../components/icon';
import { can } from '../lib/can';
import { useAccess } from '../lib/session';
import { Button, Sheet, TextField } from '../ui/components';
import { MasterFormSheet } from './form-sheet';
import type { MasterConfig, Row } from './types';

// "Add City / Department / Client …" from inside another form's dropdown, as the web's
// src/features/master-data/quick-add.tsx: a missing entry no longer means leaving a half-filled
// form. The popup is that master-data screen's own create form (same fields, same POST), and the
// new entry is picked in the dropdown once saved.

/** What a SelectField needs to show its "Add …" button. */
export type QuickAdd = { label: string; open: () => void };

/** The button under a dropdown's choices. `close` shuts the dropdown first: one sheet at a time. */
export function QuickAddButton({ add, close }: { add: QuickAdd; close: () => void }) {
  return (
    <Button
      label={add.label}
      variant="outline"
      icon={(fg) => <Icon name="plus" size={18} color={fg} />}
      onPress={() => {
        close();
        add.open();
      }}
    />
  );
}

type Adding = { config: MasterConfig; onCreated: (row: Row) => void } | { text: string; onText: (value: string) => void };

/** One per form: `master` / `text` make a field's `add`, and `sheet` is rendered once in the form. */
export function useQuickAdd(): {
  master: (config: MasterConfig, onCreated: (row: Row) => void) => QuickAdd | undefined;
  text: (label: string, onText: (value: string) => void) => QuickAdd;
  sheet: ReactNode;
} {
  const access = useAccess();
  const [adding, setAdding] = useState<Adding | null>(null);
  const close = () => setAdding(null);
  // iOS cannot open a second modal while the dropdown's is still closing
  const open = (next: Adding) => () => void setTimeout(() => setAdding(next), 350);

  return {
    // only for someone who could create it on that screen; the server checks the same permission
    master: (config, onCreated) =>
      can(access, config.module, 'create')
        ? { label: config.modalTitle.create.replace(/^Create/, 'Add'), open: open({ config, onCreated }) }
        : undefined,
    // for a dropdown with a fixed list: the typed value is kept on this record only, as on the web
    text: (label, onText) => ({ label: `Add ${label}`, open: open({ text: label, onText }) }),
    sheet: !adding ? null : 'config' in adding ? (
      <MasterFormSheet config={adding.config} open record={null} onCreated={adding.onCreated} onClose={close} />
    ) : (
      <TextSheet
        label={adding.text}
        onClose={close}
        onSave={(value) => {
          adding.onText(value);
          close();
        }}
      />
    ),
  };
}

function TextSheet({ label, onSave, onClose }: { label: string; onSave: (value: string) => void; onClose: () => void }) {
  const [value, setValue] = useState('');
  const text = value.trim();
  return (
    <Sheet open title={`Add ${label}`} onClose={onClose}>
      <TextField label={label} required value={value} onChangeText={setValue} maxLength={120} />
      <Button label="Add" disabled={!text} onPress={() => onSave(text)} />
    </Sheet>
  );
}
