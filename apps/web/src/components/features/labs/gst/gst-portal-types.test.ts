import { describe, expect, it } from 'vitest';
import {
  computeGstr1Totals,
  computeGstr2bEligibleItc,
  computeGstr3bSetOff,
  computeInvoiceTaxSplit,
  DEFAULT_GST_FULL_PORTAL_STATE,
} from './gst-portal-types';

describe('GST Portal Computation & ITC Set-off Engine', () => {
  it('splits intra-state Kerala (32 -> 32) into CGST/SGST and inter-state (32 -> 29) into IGST', () => {
    const intra = computeInvoiceTaxSplit(100000, 18, '32', '32');
    expect(intra).toEqual({ igst: 0, cgst: 9000, sgst: 9000 });

    const inter = computeInvoiceTaxSplit(100000, 18, '32', '29');
    expect(inter).toEqual({ igst: 18000, cgst: 0, sgst: 0 });
  });

  it('aggregates GSTR-1 outward supplies and GSTR-2B eligible ITC accurately', () => {
    const ret = DEFAULT_GST_FULL_PORTAL_STATE.activeReturnPeriod;
    const g1 = computeGstr1Totals(ret);
    expect(g1.b2bTaxable).toBe(300000);
    expect(g1.b2cTaxable).toBe(95000);
    expect(g1.outwardTax).toEqual({ igst: 21600, cgst: 18575, sgst: 18575, cess: 0 });

    const g2b = computeGstr2bEligibleItc(ret);
    expect(g2b).toEqual({ igst: 19800, cgst: 7650, sgst: 7650, cess: 0 });
  });

  it('applies exact Section 49A / Rule 88A ITC set-off order (IGST exhausted first, never CGST vs SGST)', () => {
    const { activeReturnPeriod, cashLedger, creditLedger } = DEFAULT_GST_FULL_PORTAL_STATE;
    const setoff = computeGstr3bSetOff(activeReturnPeriod, cashLedger, creditLedger);

    // Available IGST credit = 6,400 + 19,800 = 26,200
    // Outward IGST = 21,600 -> 21,600 offset, leaving 4,600 IGST credit -> offsets CGST!
    expect(setoff.itcUtilizedFromIgst.igst).toBe(21600);
    expect(setoff.itcUtilizedFromIgst.cgst).toBe(4600);
    expect(setoff.itcUtilizedFromIgst.sgst).toBe(0);

    // Available CGST credit = 3,100 + 7,650 = 10,750 -> offsets remaining CGST (18,575 - 4,600 = 13,975)
    expect(setoff.itcUtilizedFromCgst.cgst).toBe(10750);
    expect(setoff.taxPayableInCash.cgst).toBe(3225);

    // Available SGST credit = 3,100 + 7,650 = 10,750 -> offsets SGST (18,575) -> Cash SGST = 7,825
    expect(setoff.itcUtilizedFromSgst.sgst).toBe(10750);
    expect(setoff.taxPayableInCash.sgst).toBe(7825);

    // Cash Ledger has 4,200 CGST (enough for 3,225) and 4,200 SGST (shortfall 3,625 -> needs PMT-06 challan!)
    expect(setoff.additionalCashRequired.cgst).toBe(0);
    expect(setoff.additionalCashRequired.sgst).toBe(3625);
    expect(setoff.totalAdditionalCashRequired).toBe(3625);
  });
});
