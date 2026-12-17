import { z } from 'zod';

export const idParams = z.object({ id: z.uuid() });

/** 'YYYY-MM-DD' calendar day. */
export const dayKey = z.iso.date();

/** ISO datetime that must carry an offset or Z. */
export const isoDateTime = z.iso.datetime({ offset: true });

export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(50).default(20),
};

/** Inclusive row range for Supabase .range(). */
export const pageRange = (page: number, pageSize: number): [number, number] => [
  (page - 1) * pageSize,
  page * pageSize - 1,
];
