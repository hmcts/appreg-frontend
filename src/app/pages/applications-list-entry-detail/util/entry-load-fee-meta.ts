import { ApplicationCodeGetDetailDto, EntryGetDetailDto } from '@openapi';
import { CivilFeeMeta } from '@shared-types/civil-fee/civil-fee';

/**
 * @param savedPence
 * @param codePence
 * @returns boolean savedPence !== codePence
 */
function feeAmountDiffers(savedPence?: number, codePence?: number): boolean {
  return typeof savedPence === 'number' && Math.round(savedPence) !== codePence;
}

export function codeFeeMeta(code: ApplicationCodeGetDetailDto): CivilFeeMeta {
  return {
    feeReference: code.feeReference ?? null,
    feeDescription: code.feeDescription ?? null,
    feeAmount: code.feeAmount ?? null,
    offsiteFeeReference: code.offsiteFeeReference ?? null,
    offsiteFeeDescription: code.offsiteFeeDescription ?? null,
    offsiteFeeAmount: code.offsiteFeeAmount ?? null,
  };
}

/**
 * @param savedFees
 * @param code
 * @returns boolean whether the saved fee reference is different from the app code reference details
 */
export function feeDetailsDiffer(
  savedFees: CivilFeeMeta | null,
  code: ApplicationCodeGetDetailDto | null,
): boolean {
  if (!code) {
    return false;
  }

  const mainReference = savedFees?.feeReference?.trim();
  const offsiteReference = savedFees?.offsiteFeeReference?.trim();

  return (
    (mainReference !== undefined &&
      mainReference !== (code.feeReference?.trim() ?? '')) ||
    (offsiteReference !== undefined &&
      offsiteReference !== (code.offsiteFeeReference?.trim() ?? '')) ||
    feeAmountDiffers(savedFees?.feeAmount?.value, code.feeAmount?.value) ||
    feeAmountDiffers(
      savedFees?.offsiteFeeAmount?.value,
      code.offsiteFeeAmount?.value,
    )
  );
}

export function savedFeeMeta(
  entry: EntryGetDetailDto,
  code: ApplicationCodeGetDetailDto,
): CivilFeeMeta {
  if (!entry.fees?.length) {
    return codeFeeMeta(code);
  }

  const mainFee = entry.fees.find((fee) => fee.offsite !== true);
  const offsiteFee = entry.fees.find((fee) => fee.offsite === true);
  const amount = (value?: number) =>
    value === null || value === undefined
      ? null
      : { value: value * 100, currency: 'GBP' };

  // A blank reference marks a saved fee row with no reference.
  return {
    feeReference: mainFee ? (mainFee.reference ?? '') : null,
    feeDescription: mainFee?.description ?? null,
    feeAmount: amount(mainFee?.value),
    offsiteFeeReference: offsiteFee ? (offsiteFee.reference ?? '') : null,
    offsiteFeeDescription: offsiteFee?.description ?? null,
    offsiteFeeAmount: amount(offsiteFee?.value),
  };
}
