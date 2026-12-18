import type { Employee, EntryStatus } from '../../lib/types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select, type SelectOption } from '../ui/Select';

export interface FilterValues {
  from: string;
  to: string;
  userId: string;
  status: EntryStatus | '';
}

const STATUS_OPTIONS: SelectOption[] = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'corrected', label: 'Corrected' },
];

function isStatus(value: string): value is EntryStatus | '' {
  return STATUS_OPTIONS.some((option) => option.value === value);
}

interface TimeEntryFiltersProps {
  values: FilterValues;
  onChange: (values: FilterValues) => void;
  onReset: () => void;
  employees: Employee[] | undefined;
  employeesLoading: boolean;
  dateError?: string;
}

export function TimeEntryFiltersBar({
  values,
  onChange,
  onReset,
  employees,
  employeesLoading,
  dateError,
}: TimeEntryFiltersProps) {
  const employeeOptions: SelectOption[] = [
    { value: '', label: employeesLoading ? 'Loading employees…' : 'All employees' },
    ...[...(employees ?? [])]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((employee) => ({ value: employee.id, label: employee.name })),
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-start">
      <Input
        label="From"
        type="date"
        value={values.from}
        max={values.to || undefined}
        onChange={(e) => onChange({ ...values, from: e.target.value })}
        error={dateError}
      />
      <Input
        label="To"
        type="date"
        value={values.to}
        min={values.from || undefined}
        onChange={(e) => onChange({ ...values, to: e.target.value })}
      />
      <Select
        label="Employee"
        value={values.userId}
        options={employeeOptions}
        onChange={(e) => onChange({ ...values, userId: e.target.value })}
      />
      <Select
        label="Status"
        value={values.status}
        options={STATUS_OPTIONS}
        onChange={(e) => {
          const status = e.target.value;
          if (isStatus(status)) onChange({ ...values, status });
        }}
      />
      <div className="flex sm:col-span-2 lg:col-span-1 lg:pt-6">
        <Button variant="ghost" onClick={onReset} className="w-full lg:w-auto">
          Reset
        </Button>
      </div>
    </div>
  );
}
