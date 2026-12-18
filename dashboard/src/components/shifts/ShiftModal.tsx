import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCreateShift, useUpdateShift } from '../../hooks/useShifts';
import { errorMessage } from '../../lib/api';
import {
  dayKeyOf,
  dayKeyToLocalInput,
  formatLongDayKey,
  formatMinutes,
  isoToLocalInput,
  localInputToIso,
  minutesBetween,
} from '../../lib/time';
import type { Employee, Shift } from '../../lib/types';
import { AlertIcon } from '../icons';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

const MAX_SHIFT_HOURS = 16;
const LOCATION_MAX = 120;
const DEFAULT_LOCATION = 'Main Office';
const DEFAULT_START = '09:00';
const DEFAULT_END = '17:00';

export type ShiftModalTarget =
  | { mode: 'create'; employee: Employee; day: string }
  | { mode: 'edit'; shift: Shift; employeeName: string };

interface ShiftValues {
  planned_start: string;
  planned_end: string;
  location: string;
}

type SetServerError = (message: string) => void;

interface ShiftModalProps {
  target: ShiftModalTarget | null;
  onClose: () => void;
}

export function ShiftModal({ target, onClose }: ShiftModalProps) {
  const create = useCreateShift();
  const update = useUpdateShift();
  const busy = create.isPending || update.isPending;
  const toggling = update.isPending && update.variables?.body.cancelled !== undefined;

  const close = () => {
    if (!busy) onClose();
  };

  const onError = (fallback: string, setServerError: SetServerError) => (err: unknown) => {
    const message = errorMessage(err, fallback);
    setServerError(message);
    toast.error(message);
  };

  const handleSave = (values: ShiftValues, setServerError: SetServerError) => {
    if (!target) return;
    if (target.mode === 'create') {
      create.mutate(
        { user_id: target.employee.id, ...values },
        {
          onSuccess: () => {
            toast.success(`Shift created for ${target.employee.name}`);
            onClose();
          },
          onError: onError('Could not create the shift', setServerError),
        },
      );
    } else {
      update.mutate(
        { id: target.shift.id, body: values },
        {
          onSuccess: () => {
            toast.success(`Shift for ${target.employeeName} updated`);
            onClose();
          },
          onError: onError('Could not update the shift', setServerError),
        },
      );
    }
  };

  const handleToggle = (setServerError: SetServerError) => {
    if (target?.mode !== 'edit') return;
    const cancelled = !target.shift.cancelled;
    update.mutate(
      { id: target.shift.id, body: { cancelled } },
      {
        onSuccess: () => {
          toast.success(
            cancelled
              ? `Shift for ${target.employeeName} cancelled`
              : `Shift for ${target.employeeName} restored`,
          );
          onClose();
        },
        onError: onError(
          cancelled ? 'Could not cancel the shift' : 'Could not restore the shift',
          setServerError,
        ),
      },
    );
  };

  let formKey = 'none';
  if (target?.mode === 'create') formKey = `create-${target.employee.id}-${target.day}`;
  else if (target?.mode === 'edit') formKey = `edit-${target.shift.id}`;

  return (
    <Modal
      open={target !== null}
      onClose={close}
      title={target?.mode === 'edit' ? 'Edit shift' : 'New shift'}
      description="Times are in Cairo time (Africa/Cairo)."
    >
      {target && (
        <ShiftForm
          key={formKey}
          target={target}
          busy={busy}
          toggling={toggling}
          onCancel={close}
          onSave={handleSave}
          onToggle={handleToggle}
        />
      )}
    </Modal>
  );
}

interface ShiftFormProps {
  target: ShiftModalTarget;
  busy: boolean;
  toggling: boolean;
  onCancel: () => void;
  onSave: (values: ShiftValues, setServerError: SetServerError) => void;
  onToggle: (setServerError: SetServerError) => void;
}

interface FormErrors {
  start?: string;
  end?: string;
  location?: string;
}

function initialValues(target: ShiftModalTarget) {
  if (target.mode === 'create') {
    return {
      start: dayKeyToLocalInput(target.day, DEFAULT_START),
      end: dayKeyToLocalInput(target.day, DEFAULT_END),
      location: DEFAULT_LOCATION,
    };
  }
  return {
    start: isoToLocalInput(target.shift.planned_start),
    end: isoToLocalInput(target.shift.planned_end),
    location: target.shift.location,
  };
}

function ShiftForm({ target, busy, toggling, onCancel, onSave, onToggle }: ShiftFormProps) {
  const [start, setStart] = useState(() => initialValues(target).start);
  const [end, setEnd] = useState(() => initialValues(target).end);
  const [location, setLocation] = useState(() => initialValues(target).location);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const startIso = localInputToIso(start);
  const endIso = localInputToIso(end);
  const trimmedLocation = location.trim();
  const duration = startIso && endIso ? minutesBetween(startIso, endIso) : 0;

  const errors: FormErrors = {};
  if (!startIso) errors.start = 'Enter a valid start time';
  if (!endIso) errors.end = 'Enter a valid end time';
  else if (startIso && Date.parse(endIso) <= Date.parse(startIso)) {
    errors.end = 'End must be after start';
  } else if (duration > MAX_SHIFT_HOURS * 60) {
    errors.end = `A shift cannot be longer than ${MAX_SHIFT_HOURS} hours`;
  }
  if (!trimmedLocation) errors.location = 'Location is required';
  else if (trimmedLocation.length > LOCATION_MAX) {
    errors.location = `Location must be at most ${LOCATION_MAX} characters`;
  }
  const hasErrors = Object.keys(errors).length > 0;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setServerError(null);
    if (hasErrors || !startIso || !endIso) return;
    onSave({ planned_start: startIso, planned_end: endIso, location: trimmedLocation }, setServerError);
  };

  const handleToggle = () => {
    setServerError(null);
    onToggle(setServerError);
  };

  const employeeName = target.mode === 'create' ? target.employee.name : target.employeeName;
  const day = target.mode === 'create' ? target.day : dayKeyOf(target.shift.planned_start);
  const cancelled = target.mode === 'edit' && target.shift.cancelled;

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

      <dl className="grid gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">Employee</dt>
          <dd className="truncate font-medium text-slate-900">{employeeName}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">Day</dt>
          <dd className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
            {formatLongDayKey(day)}
            {cancelled && <Badge tone="slate">Cancelled</Badge>}
          </dd>
        </div>
      </dl>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Start"
          type="datetime-local"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          error={submitted ? errors.start : undefined}
          disabled={busy}
          required
        />
        <Input
          label="End"
          type="datetime-local"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          error={submitted ? errors.end : undefined}
          hint={duration > 0 ? `Duration ${formatMinutes(duration)}` : undefined}
          disabled={busy}
          required
        />
      </div>

      <Input
        label="Location"
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        error={submitted ? errors.location : undefined}
        maxLength={LOCATION_MAX}
        disabled={busy}
        required
      />

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
        {target.mode === 'edit' && (
          <Button
            variant={cancelled ? 'success' : 'danger'}
            onClick={handleToggle}
            loading={toggling}
            disabled={busy}
          >
            {cancelled ? 'Restore shift' : 'Cancel shift'}
          </Button>
        )}
        <div className="flex flex-col-reverse gap-2 sm:ml-auto sm:flex-row">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Close
          </Button>
          <Button type="submit" loading={busy && !toggling} disabled={busy}>
            {target.mode === 'create' ? 'Create shift' : 'Save changes'}
          </Button>
        </div>
      </div>
    </form>
  );
}
