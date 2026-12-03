import { describe, expect, it } from 'vitest';
import {
  checkCompanyNameAvailability,
  computeMcaSpiceFees,
  DEMO_MASTER_COMPANIES,
  getRocForState,
} from './mca-types';

describe('MCA V3 SPICe+ Fee, RoC & Name Availability Engine', () => {
  it('applies ₹0 MCA filing fee for Authorised Capital <= ₹15 Lakh and computes Kerala stamp duty', () => {
    const fees10L = computeMcaSpiceFees(1000000, 'Kerala');
    expect(fees10L.mcaFilingFee).toBe(0);
    expect(fees10L.moaStampDuty).toBe(1000);
    expect(fees10L.aoaStampDuty).toBe(1000);
    expect(fees10L.totalPayable).toBe(2231);

    const fees20L = computeMcaSpiceFees(2000000, 'Kerala');
    expect(fees20L.mcaFilingFee).toBe(3000);
    expect(fees20L.aoaStampDuty).toBe(2000);
  });

  it('maps Kerala to RoC-Ernakulam', () => {
    expect(getRocForState('Kerala')).toBe('RoC-Ernakulam');
    expect(getRocForState('Karnataka')).toBe('RoC-Bangalore');
  });

  it('validates Private/OPC suffixes and detects duplicate demo company names', () => {
    const missingSuffix = checkCompanyNameAvailability(
      'MALABAR TECH VENTURES',
      'Private',
      DEMO_MASTER_COMPANIES,
    );
    expect(missingSuffix.ok).toBe(false);

    const duplicate = checkCompanyNameAvailability(
      'INFOPARK TECH SOLUTIONS PRIVATE LIMITED',
      'Private',
      DEMO_MASTER_COMPANIES,
    );
    expect(duplicate.ok).toBe(false);

    const valid = checkCompanyNameAvailability(
      'KOCHI QUANTUM SYSTEMS PRIVATE LIMITED',
      'Private',
      DEMO_MASTER_COMPANIES,
    );
    expect(valid.ok).toBe(true);
  });
});
