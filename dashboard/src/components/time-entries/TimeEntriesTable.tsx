import { formatDate, formatMinutes, formatTime, isLate, isSameCairoDay, formatShortDate } from '../../lib/time';
import type { TimeEntry } from '../../lib/types';
import { PencilIcon } from '../icons';
import { InProgressBadge, LateBadge, OvertimeBadge, StatusBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Table, TableSkeletonRows, TBody, TD, TH, THead, TR } from '../ui/Table';
import { ApproveButton } from './ApproveButton';

const COLUMNS = [
  'Employee',
  'Date',
  'Clock in',
  'Clock out',
  'Break',
  'Worked',
  'Overtime',
  'Late',
  'Status',
  'Actions',
];

const muted = <span className="text-slate-300">—</span>;

interface TimeEntriesTableProps {
  entries: TimeEntry[];
  loading: boolean;
  shiftStarts: Map<string, string>;
  onCorrect: (entry: TimeEntry) => void;
}

export function TimeEntriesTable({ entries, loading, shiftStarts, onCorrect }: TimeEntriesTableProps) {
  return (
    <Table>
      <THead>
        <tr>
          {COLUMNS.map((column) => (
            <TH key={column} className={column === 'Actions' ? 'text-right' : undefined}>
              {column}
            </TH>
          ))}
        </tr>
      </THead>
      <TBody>
        {loading ? (
          <TableSkeletonRows rows={8} columns={COLUMNS.length} />
        ) : (
          entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              plannedStart={entry.shift_id ? shiftStarts.get(entry.shift_id) : undefined}
              onCorrect={onCorrect}
            />
          ))
        )}
      </TBody>
    </Table>
  );
}

interface EntryRowProps {
  entry: TimeEntry;
  plannedStart: string | undefined;
  onCorrect: (entry: TimeEntry) => void;
}

function EntryRow({ entry, plannedStart, onCorrect }: EntryRowProps) {
  const open = entry.clock_out === null;
  const late = isLate(entry.clock_in, plannedStart);

  return (
    <TR>
      <TD className="font-medium text-slate-900">{entry.profile?.name ?? 'Unknown employee'}</TD>
      <TD>{formatDate(entry.clock_in)}</TD>
      <TD className="tabular-nums">{formatTime(entry.clock_in)}</TD>
      <TD className="tabular-nums">
        {entry.clock_out ? (
          <>
            {formatTime(entry.clock_out)}
            {!isSameCairoDay(entry.clock_in, entry.clock_out) && (
              <span className="ml-1 text-xs text-slate-400">({formatShortDate(entry.clock_out)})</span>
            )}
          </>
        ) : (
          <InProgressBadge />
        )}
      </TD>
      <TD className="tabular-nums">
        {entry.break_minutes > 0 ? formatMinutes(entry.break_minutes) : muted}
      </TD>
      <TD className="font-medium text-slate-900 tabular-nums">{formatMinutes(entry.worked_minutes)}</TD>
      <TD>{entry.overtime_minutes > 0 ? <OvertimeBadge minutes={entry.overtime_minutes} /> : muted}</TD>
      <TD>{late ? <LateBadge /> : muted}</TD>
      <TD>
        <StatusBadge status={entry.status} />
        {entry.status === 'corrected' && entry.correction_note && (
          <p
            className="mt-1 max-w-48 truncate text-xs text-slate-500"
            title={entry.correction_note}
          >
            {entry.correction_note}
          </p>
        )}
      </TD>
      <TD>
        <div className="flex justify-end gap-2">
          {!open && entry.status === 'pending' && <ApproveButton entry={entry} />}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onCorrect(entry)}
            icon={<PencilIcon className="size-3.5" />}
          >
            Correct
          </Button>
        </div>
      </TD>
    </TR>
  );
}
