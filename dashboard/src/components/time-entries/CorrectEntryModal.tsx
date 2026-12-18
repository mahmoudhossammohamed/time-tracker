import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCorrectEntry } from '../../hooks/useTimeEntries';
import { errorMessage } from '../../lib/api';
import { formatDateTime, isoToLocalInput, localInputToIso } from '../../lib/time';
import type { CorrectionBody, TimeEntry } from '../../lib/types';
import { AlertIcon } from '../icons';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Textarea } from '../ui/Textarea';

const NOTE_MIN = 3;
const NOTE_MAX = 500;

interface CorrectEntryModalProps {
  entry: TimeEntry | null;
  onClose: () => void;
}

export function CorrectEntryModal({ entry, onClose }: CorrectEntryModalProps) {
  const correct = useCorrectEntry();
  const close = () => {
    if (!correct.isPending) onClose();
  };

  return (
    <Modal
      open={entry !== null}
      onClose={close}
      title="Correct time entry"
      description={
        entry
          ? `${entry.profile?.name ?? 'Unknown employee'} · clocked in ${formatDateTime(entry.clock_in)}`
          : undefined
      }
      className="max-w-lg"
    >
      {entry && (
        <CorrectEntryForm
          key={entry.id}
          entry={entry}
          saving={correct.isPending}
          onCancel={close}
          onSubmit={(body, setServerError) =>
            correct.mutate(
              { id: entry.id, body },
              {
                onSuccess: () => {
                  toast.success(`Entry for ${entry.profile?.name ?? 'the employee'} corrected`);
                  onClose();
                },
                onError: (err) => {
                  const message = errorMessage(err, 'Could not save the correction');
                  setServerError(message);
                  toast.error(message);
                },
              },
            )
          }
        />
      )}
    </Modal>
  );
}

interface CorrectEntryFormProps {
  entry: TimeEntry;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (body: CorrectionBody, setServerError: (message: string) => void) => void;
}

interface FormErrors {
  clockIn?: string;
  clockOut?: string;
  note?: string;
}

function CorrectEntryForm({ entry, saving, onCancel, onSubmit }: CorrectEntryFormProps) {
  const isOpen = entry.clock_out === null;
  const [clockIn, setClockIn] = useState(() => isoToLocalInput(entry.clock_in));
  const [clockOut, setClockOut] = useState(() =>
    entry.clock_out ? isoToLocalInput(entry.clock_out) : '',
  );
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [noteTouched, setNoteTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const clockInIso = clockIn ? localInputToIso(clockIn) : null;
  const clockOutIso = clockOut ? localInputToIso(clockOut) : null;
  const trimmedNote = note.trim();

  const errors: FormErrors = {};
  if (!clockInIso) errors.clockIn = 'Enter a valid clock in time';
  if (clockOut && !clockOutIso) errors.clockOut = 'Enter a valid clock out time';
  else if (!clockOut && !isOpen) errors.clockOut = 'Clock out is required for a closed entry';
  else if (clockInIso && clockOutIso && Date.parse(clockOutIso) <= Date.parse(clockInIso)) {
    errors.clockOut = 'Clock out must be after clock in';
  }
  if (trimmedNote.length < NOTE_MIN) errors.note = `Note must be at least ${NOTE_MIN} characters`;
  else if (trimmedNote.length > NOTE_MAX) errors.note = `Note must be at most ${NOTE_MAX} characters`;

  const hasErrors = Object.keys(errors).length > 0;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setServerError(null);
    if (hasErrors || !clockInIso) return;

    const body: CorrectionBody = { clock_in: clockInIso, note: trimmedNote };
    if (clockOutIso) body.clock_out = clockOutIso;
    onSubmit(body, setServerError);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
        >
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Clock in"
          type="datetime-local"
          value={clockIn}
          onChange={(e) => setClockIn(e.target.value)}
          error={submitted ? errors.clockIn : undefined}
          disabled={saving}
          required
        />
        <Input
          label="Clock out"
          type="datetime-local"
          value={clockOut}
          onChange={(e) => setClockOut(e.target.value)}
          error={submitted ? errors.clockOut : undefined}
          hint={isOpen ? 'Leave empty to keep the entry open' : undefined}
          disabled={saving}
          required={!isOpen}
        />
      </div>
      <p className="-mt-2 text-xs text-slate-500">Times are in Cairo time (Africa/Cairo).</p>

      <Textarea
        label="Correction note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => setNoteTouched(true)}
        error={submitted || noteTouched ? errors.note : undefined}
        hint={`${trimmedNote.length}/${NOTE_MAX} characters, minimum ${NOTE_MIN}`}
        placeholder="Why is this entry being corrected?"
        maxLength={NOTE_MAX}
        rows={3}
        disabled={saving}
        required
      />

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {saving ? 'Saving…' : 'Save correction'}
        </Button>
      </div>
    </form>
  );
}
