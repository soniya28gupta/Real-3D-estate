import React, { useMemo } from 'react';
import { applyCardTiltAndSpotlight, resetCardTilt } from '../utils/motion.ts';
import { AmbientPrism3D } from './AmbientPrism3D.tsx';

interface AffordabilitySectionProps {
  priceRupees: number;
  downPaymentRupees: number;
  interestRate: number;
  tenureYears: number;
  onChange: (next: {
    priceRupees?: number;
    downPaymentRupees?: number;
    interestRate?: number;
    tenureYears?: number;
  }) => void;
  selectedPropertyName?: string | null;
}

export const AffordabilitySection: React.FC<AffordabilitySectionProps> = ({
  priceRupees,
  downPaymentRupees,
  interestRate,
  tenureYears,
  onChange,
  selectedPropertyName,
}) => {
  const { monthlyEmi, principal, totalInterest, totalPayable, principalPct } = useMemo(() => {
    const P = Math.max(0, priceRupees - downPaymentRupees);
    const r = Math.max(0, interestRate) / 1200;
    const n = Math.max(1, tenureYears) * 12;
    const emi = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const total = emi * n;
    const interest = Math.max(0, total - P);
    const pPct = total > 0 ? Math.round((P / total) * 100) : 100;
    return {
      monthlyEmi: Number.isFinite(emi) ? Math.round(emi) : 0,
      principal: P,
      totalInterest: Math.round(interest),
      totalPayable: Math.round(total),
      principalPct: pPct,
    };
  }, [priceRupees, downPaymentRupees, interestRate, tenureYears]);

  const downPct = priceRupees > 0 ? Math.min(100, Math.round((downPaymentRupees / priceRupees) * 100)) : 0;

  return (
    <section
      id="afford"
      aria-labelledby="afford-heading"
      className="relative overflow-hidden bg-[#F3EFE8] border-b border-[#E4DDD2]"
    >
      <AmbientPrism3D
        size={136}
        tone="light"
        className="hidden lg:block absolute bottom-10 left-8 z-0 opacity-60"
      />
      <div className="relative z-10 mx-auto max-w-[1360px] px-5 sm:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left column: Narrative & inputs */}
          <div className="lg:col-span-7">
            <p className="text-[12px] tracking-[0.1em] text-[#8C6526] mb-3">
              Financial Planning · Estimate
            </p>
            <h2
              id="afford-heading"
              className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.08] text-[#191715]"
            >
              Affordability Calculator
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#5F584F] max-w-[54ch]">
              Model indicative monthly housing finance obligations for{' '}
              {selectedPropertyName ? (
                <strong className="font-medium text-[#191715]">{selectedPropertyName}</strong>
              ) : (
                'any residence in our portfolio'
              )}
              . Figures are displayed in Indian Rupees.
            </p>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <label className="block">
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span className="text-[12px] font-medium tracking-[0.04em] text-[#4A443C]">
                    Property price (₹)
                  </span>
                  <span className="text-[12px] tabular-nums text-[#8C6526]">
                    ₹{(priceRupees / 1e7).toFixed(2)} Cr
                  </span>
                </div>
                <input
                  type="number"
                  min={5000000}
                  max={500000000}
                  step={500000}
                  value={priceRupees}
                  onChange={(e) => onChange({ priceRupees: Math.max(0, Number(e.target.value)) })}
                  className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] tabular-nums text-[#191715] min-h-[46px]"
                />
                <input
                  type="range"
                  aria-label="Property price slider"
                  min={20000000}
                  max={200000000}
                  step={1000000}
                  value={Math.min(200000000, Math.max(20000000, priceRupees))}
                  onChange={(e) => onChange({ priceRupees: Number(e.target.value) })}
                  data-cursor="ADJUST"
                  className="mt-2.5 w-full accent-[#8C6526] cursor-pointer"
                />
              </label>

              <label className="block">
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span className="text-[12px] font-medium tracking-[0.04em] text-[#4A443C]">
                    Down payment (₹)
                  </span>
                  <span className="text-[12px] tabular-nums text-[#8C6526]">{downPct}%</span>
                </div>
                <input
                  type="number"
                  min={0}
                  max={priceRupees}
                  step={500000}
                  value={downPaymentRupees}
                  onChange={(e) =>
                    onChange({ downPaymentRupees: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] tabular-nums text-[#191715] min-h-[46px]"
                />
                <input
                  type="range"
                  aria-label="Down payment slider"
                  min={0}
                  max={Math.max(10000000, priceRupees)}
                  step={500000}
                  value={Math.min(priceRupees, downPaymentRupees)}
                  onChange={(e) => onChange({ downPaymentRupees: Number(e.target.value) })}
                  className="mt-2.5 w-full accent-[#8C6526] cursor-pointer"
                />
              </label>

              <label className="block">
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span className="text-[12px] font-medium tracking-[0.04em] text-[#4A443C]">
                    Annual interest rate (%)
                  </span>
                  <span className="text-[12px] tabular-nums text-[#5F584F]">p.a.</span>
                </div>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.1}
                  value={interestRate}
                  onChange={(e) => onChange({ interestRate: Math.max(0, Number(e.target.value)) })}
                  className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] tabular-nums text-[#191715] min-h-[46px]"
                />
                <input
                  type="range"
                  aria-label="Interest rate slider"
                  min={5}
                  max={14}
                  step={0.1}
                  value={Math.min(14, Math.max(5, interestRate))}
                  onChange={(e) => onChange({ interestRate: Number(e.target.value) })}
                  className="mt-2.5 w-full accent-[#8C6526] cursor-pointer"
                />
              </label>

              <label className="block">
                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span className="text-[12px] font-medium tracking-[0.04em] text-[#4A443C]">
                    Loan tenure (years)
                  </span>
                  <span className="text-[12px] tabular-nums text-[#5F584F]">
                    {tenureYears * 12} months
                  </span>
                </div>
                <input
                  type="number"
                  min={1}
                  max={35}
                  step={1}
                  value={tenureYears}
                  onChange={(e) =>
                    onChange({ tenureYears: Math.max(1, Math.min(35, Number(e.target.value))) })
                  }
                  className="w-full bg-[#FBF9F5] border border-[#D8CFC2] px-4 py-3 text-[15px] tabular-nums text-[#191715] min-h-[46px]"
                />
                <input
                  type="range"
                  aria-label="Loan tenure slider"
                  min={5}
                  max={30}
                  step={1}
                  value={Math.min(30, Math.max(5, tenureYears))}
                  onChange={(e) => onChange({ tenureYears: Number(e.target.value) })}
                  className="mt-2.5 w-full accent-[#8C6526] cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Right column: 3D tilted summary ledger */}
          <div
            onMouseMove={(e) => applyCardTiltAndSpotlight(e, 3.2, 4.0)}
            onMouseLeave={resetCardTilt}
            className="ev-tilt-card ev-spotlight-surface lg:col-span-5 bg-[#FBF9F5] border border-[#E4DDD2] p-6 sm:p-8"
          >
            <div className="relative z-[2]">
              <p className="text-[11px] tracking-[0.08em] text-[#5F584F]">
                Indicative monthly payment
              </p>
              <p className="mt-2 font-serif text-[clamp(2.4rem,4vw,3.4rem)] leading-none tabular-nums text-[#191715]">
                ₹{monthlyEmi.toLocaleString('en-IN')}
              </p>

              {/* Proportional visual bar */}
              <div className="mt-8">
                <div className="w-full h-2.5 flex overflow-hidden bg-[#EBE5DC]">
                  <div
                    className="bg-[#191715] transition-all duration-300"
                    style={{ width: `${principalPct}%` }}
                  />
                  <div
                    className="bg-[#8C6526] transition-all duration-300"
                    style={{ width: `${100 - principalPct}%` }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#5F584F] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#191715] inline-block" />
                    Principal ({principalPct}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#8C6526] inline-block" />
                    Interest ({100 - principalPct}%)
                  </span>
                </div>
              </div>

              <dl className="mt-8 divide-y divide-[#E4DDD2] border-t border-[#E4DDD2] text-[14px]">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-[#5F584F]">Loan principal</dt>
                  <dd className="font-medium tabular-nums text-[#191715]">
                    ₹{principal.toLocaleString('en-IN')}
                  </dd>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-[#5F584F]">Estimated interest</dt>
                  <dd className="font-medium tabular-nums text-[#191715]">
                    ₹{totalInterest.toLocaleString('en-IN')}
                  </dd>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-[#5F584F]">Total repayment</dt>
                  <dd className="font-medium tabular-nums text-[#8C6526]">
                    ₹{totalPayable.toLocaleString('en-IN')}
                  </dd>
                </div>
              </dl>

              <p className="mt-6 text-[12px] leading-[1.55] text-[#6E675F]">
                Estimate only. Excludes stamp duty, registration charges, legal fees, taxes, and
                property insurance. Not financial advice.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
