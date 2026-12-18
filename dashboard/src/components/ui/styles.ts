export const fieldBase =
  'block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';

export const fieldError = 'ring-red-400 focus:ring-red-500';

export const labelBase = 'block text-sm font-medium text-slate-700';

/** aria-describedby value matching the message rendered by Field. */
export const describedBy = (id: string, error?: string, hint?: unknown) =>
  error || hint ? `${id}-msg` : undefined;
