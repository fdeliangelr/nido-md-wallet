import type { Expense } from './schema';

export interface ExpenseMeta {
  title?: string;
  category?: string;
  type?: string;
  petName?: string;
  splitRatio?: string;
  payerMode?: 'single' | 'both';
  payerUserId?: number | null;
  paidBoth?: boolean;
  paymentMethod?: 'transfer' | 'cash';
  paymentAlias?: string;
}

export const parseExpenseMeta = (description: string | null | undefined): ExpenseMeta => {
  if (!description) return {};

  try {
    const parsed = JSON.parse(description);
    if (parsed && typeof parsed === 'object') {
      return parsed as ExpenseMeta;
    }
  } catch (error) {}

  return { title: description };
};

export const mapExpense = (row: Expense) => {
  const meta = parseExpenseMeta(row.description);
  const type =
    meta.type === 'pareja' ||
    meta.type === 'personal' ||
    meta.type === 'mascota' ||
    meta.type === 'liquidacion'
      ? meta.type
      : row.category === 'personal'
        ? 'personal'
        : row.category === 'mascotas'
          ? 'mascota'
          : 'pareja';

  return {
    id: row.id,
    title:
      typeof meta.title === 'string' && meta.title.trim() ? meta.title : 'Gasto',
    amount: Number(row.amount),
    currency: row.currency,
    category:
      typeof meta.category === 'string' && meta.category
        ? meta.category
        : type === 'mascota'
          ? 'mascota'
          : 'otros',
    type,
    petName: typeof meta.petName === 'string' ? meta.petName : undefined,
    splitRatio:
      typeof meta.splitRatio === 'string' ? meta.splitRatio : '50_50',
    payerMode:
      meta.payerMode === 'both'
        ? 'both'
        : meta.payerMode === 'single'
          ? 'single'
          : undefined,
    payerUserId:
      typeof meta.payerUserId === 'number' ? meta.payerUserId : null,
    paidBoth: meta.paidBoth === true,
    paymentMethod:
      meta.paymentMethod === 'cash'
        ? 'cash'
        : meta.paymentMethod === 'transfer'
          ? 'transfer'
          : undefined,
    paymentAlias:
      typeof meta.paymentAlias === 'string' && meta.paymentAlias.trim()
        ? meta.paymentAlias.trim()
        : undefined,
    date:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : String(row.createdAt),
    deletionReason: row.deletionReason,
  };
};
