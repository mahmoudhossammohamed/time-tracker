import type { Employee } from '../../lib/types';
import type { ReportFilters } from '../../hooks/useReports';
import { cn } from '../../lib/cn';
import { Input } from '../ui/Input';
import { Select, type SelectOption } from '../ui/Select';

export interface RangePreset {
  label: string;
  range: () => { from: string; to: string };
}

interface ReportFiltersBarProps {
  values: ReportFilters;
  onChange: (values: ReportFilters) => void;
  presets: RangePreset[];
  employees: Employee[] | undefined;
  employeesLoading: boolean;
  rangeError?: string;
}

export function ReportFiltersBar({
  values,
  onChange,
  presets,
  employees,
  employeesLoading,
  rangeError,
}: ReportFiltersBarProps) {
  const employeeOptions: SelectOption[] = [
    { value: '', label: employeesLoading ? 'Loading employees…' : 'All employees' },
    ...(employees ?? [])
      .filter((e) => e.role === 'employee')
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((e) => ({ value: e.id, label: e.name })),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:items-start">
        <Input
          label="From"
          type="date"
          value={values.from}
          onChange={(e) => onChange({ ...values, from: e.target.value })}
          error={rangeError}
        />
        <Input
          label="To"
          type="date"
          value={values.to}
          onChange={(e) => onChange({ ...values, to: e.target.value })}
        />
        <div className="sm:col-span-2 lg:col-span-1">
          <Select
            label="Employee"
            value={values.userId}
            options={employeeOptions}
            onChange={(e) => onChange({ ...values, userId: e.target.value })}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick ranges">
        {presets.map((preset) => {
          const range = preset.range();
          const active = range.from === values.from && range.to === values.to;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ ...values, ...range })}
              className={cn(
                'h-8 rounded-full px-3 text-xs font-medium ring-1 ring-inset transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600',
                active
                  ? 'bg-indigo-600 text-white ring-indigo-600'
                  : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
