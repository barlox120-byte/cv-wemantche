export const CREDIT_VALUE_XOF = 10;
export const MAX_ADMIN_CREDIT_ADJUSTMENT = 100000;

export type CreditAdjustMode = 'add' | 'remove';
export type CreditAdjustUnit = 'credits' | 'xof';

export type CreditComputationResult =
  | {
      ok: true;
      delta: number;
      credits: number;
      amountXof: number;
      remainderXof: number;
    }
  | {
      ok: false;
      error: string;
    };

export function computeCreditDelta(input: {
  mode: CreditAdjustMode;
  unit: CreditAdjustUnit;
  rawInput: string | number;
}): CreditComputationResult {
  const cleaned =
    typeof input.rawInput === 'number'
      ? input.rawInput
      : Number(String(input.rawInput).replace(/\s+/g, '').replace(',', '.'));

  if (!Number.isFinite(cleaned) || cleaned <= 0) {
    return {
      ok: false,
      error:
        input.unit === 'xof'
          ? 'Veuillez saisir une somme positive en FCFA.'
          : 'Veuillez saisir un nombre entier de crédits supérieur à 0.',
    };
  }

  let credits: number;
  let amountXof: number;
  let remainderXof = 0;

  if (input.unit === 'xof') {
    if (cleaned < CREDIT_VALUE_XOF) {
      return {
        ok: false,
        error: `La somme minimale est de ${CREDIT_VALUE_XOF} FCFA (1 crédit).`,
      };
    }
    const roundedXof = Math.round(cleaned);
    credits = Math.floor(roundedXof / CREDIT_VALUE_XOF);
    amountXof = credits * CREDIT_VALUE_XOF;
    remainderXof = roundedXof - amountXof;
  } else {
    if (!Number.isInteger(cleaned)) {
      return {
        ok: false,
        error: 'Le nombre de crédits doit être un entier.',
      };
    }
    credits = cleaned;
    amountXof = credits * CREDIT_VALUE_XOF;
  }

  if (credits <= 0 || credits > MAX_ADMIN_CREDIT_ADJUSTMENT) {
    return {
      ok: false,
      error: `Le montant doit correspondre entre 1 et ${MAX_ADMIN_CREDIT_ADJUSTMENT.toLocaleString('fr-FR')} crédits.`,
    };
  }

  const delta = input.mode === 'add' ? credits : -credits;
  return { ok: true, delta, credits, amountXof, remainderXof };
}

export function projectCreditBalance(currentBalance: number, delta: number): number {
  const safeCurrent = Number.isFinite(currentBalance) ? currentBalance : 0;
  return Math.max(0, safeCurrent + delta);
}

export function buildCreditAdjustmentLabel(input: {
  mode: CreditAdjustMode;
  unit: CreditAdjustUnit;
  credits: number;
  amountXof: number;
  customLabel: string;
}): string {
  const cleanCustom = input.customLabel.trim();
  const base =
    cleanCustom ||
    (input.mode === 'add' ? 'Dotation administrateur' : 'Retrait administrateur');

  if (input.unit === 'xof') {
    const formattedXof = input.amountXof.toLocaleString('fr-FR');
    const suffix = `(${formattedXof} FCFA)`;
    const combined = base.includes('FCFA') ? base : `${base} ${suffix}`;
    return combined.slice(0, 140);
  }
  return base.slice(0, 140);
}
