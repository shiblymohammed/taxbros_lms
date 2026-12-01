import { describe, expect, it } from 'vitest';
import {
  buildSampleScenarioForForm,
  computeItr1Summary,
  computeSingleHouseProperty,
  createEmptyHouseProperty,
  DEFAULT_ITR_PORTAL_STATE,
  validateItrReturn,
} from './itr-types';

describe('ITR e-Filing 2.0 Computation & Validation Engine', () => {
  it('computes default Kerala ITR-1 taxpayer summary under New Tax Regime with full 87A rebate', () => {
    const summary = computeItr1Summary(DEFAULT_ITR_PORTAL_STATE);
    // Salary 2,85,000 - 75,000 Std Deduction = 2,10,000; Other Sources = 8,481 + 14,000 = 22,481
    expect(summary.standardDeduction16ia).toBe(75000);
    expect(summary.netSalaryIncome).toBe(210000);
    expect(summary.otherSourcesIncome).toBe(22481);
    expect(summary.grossTotalIncome).toBe(232481);
    expect(summary.totalTaxLiability).toBe(0);
    // TDS1 (12,045) + TDS2 (1,400) = 13,445 refund due
    expect(summary.totalTaxesPaid).toBe(13445);
    expect(summary.refundDue).toBe(13445);
  });

  it('computes Let-Out and Self-Occupied House Property correctly under New vs Old Regime', () => {
    const letOut = {
      ...createEmptyHouseProperty('Kerala'),
      propertyType: 'Let Out' as const,
      grossRentReceived: 200000,
      localTaxesPaid: 5000,
      interestOnBorrowedCapital: 40000,
    };
    const resLetOut = computeSingleHouseProperty(letOut, false);
    // Annual value = 1,95,000; 30% std ded = 58,500; total ded = 98,500; net = 96,500
    expect(resLetOut.line1eAnnualValue).toBe(195000);
    expect(resLetOut.line1gStandard30Percent).toBe(58500);
    expect(resLetOut.line1kNetIncome).toBe(96500);

    const selfOcc = {
      ...createEmptyHouseProperty('Kerala'),
      propertyType: 'Self Occupied' as const,
      interestOnBorrowedCapital: 250000,
    };
    expect(computeSingleHouseProperty(selfOcc, false).line1kNetIncome).toBe(0);
    expect(computeSingleHouseProperty(selfOcc, true).line1kNetIncome).toBe(-200000);
  });

  it('computes ITR-2 special-rate Capital Gains (Sec 111A @ 20% and Sec 112A > 1.25L @ 12.5%)', () => {
    const itr2 = buildSampleScenarioForForm('ITR - 2');
    const summary = computeItr1Summary(itr2);
    // 111A = 85,000 (@20% = 17,000); 112A = 3,00,000 - 1,25,000 = 1,75,000 (@12.5% = 21,875) -> 38,875
    expect(summary.stcg111AEquityGain).toBe(85000);
    expect(summary.ltcg112ATaxableAbove125k).toBe(175000);
    expect(summary.taxOnSpecialRateCG).toBe(38875);
  });

  it('computes ITR-3 regular business P&L + F&O and ITR-4 presumptive 44AD/44ADA schedules', () => {
    const itr3 = buildSampleScenarioForForm('ITR - 3');
    const sum3 = computeItr1Summary(itr3);
    expect(sum3.businessProfessionIncome).toBeGreaterThan(1000000);
    expect(validateItrReturn(itr3).filter((i) => i.severity === 'ERROR')).toHaveLength(0);

    const itr4 = buildSampleScenarioForForm('ITR - 4');
    const sum4 = computeItr1Summary(itr4);
    // 3,20,000 (44AD digital) + 60,000 (44AD cash) + 4,80,000 (44ADA) = 8,60,000
    expect(sum4.businessProfessionIncome).toBe(860000);
    expect(validateItrReturn(itr4).filter((i) => i.severity === 'ERROR')).toHaveLength(0);
  });

  it('flags statutory ITR-1 eligibility errors when Agricultural Income > 5,000 or LTCG 112A > 1.25L', () => {
    const invalidItr1 = buildSampleScenarioForForm('ITR - 1');
    invalidItr1.income.agriculturalIncomeExempt = 12000;
    invalidItr1.income.capitalGains.ltcg112ASaleConsideration = 500000;
    invalidItr1.income.capitalGains.ltcg112ACostOfAcquisition = 200000; // 3L > 1.25L

    const codes = validateItrReturn(invalidItr1).map((i) => i.code);
    expect(codes).toContain('VAL-AGRI-5K');
    expect(codes).toContain('VAL-112A-125K');
  });
});
