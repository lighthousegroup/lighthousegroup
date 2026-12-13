import { useMemo, useState } from 'react';
import { formatINR } from '../utils/format';

interface EmiCalculatorProps {
  propertyPrice: number;
}

export function EmiCalculator({ propertyPrice }: EmiCalculatorProps) {
  const [downPaymentPct, setDownPaymentPct] = useState(20);
  const [interestRate, setInterestRate] = useState(8.5);
  const [tenureYears, setTenureYears] = useState(20);

  const calculation = useMemo(() => {
    const downPayment = Math.round((propertyPrice * downPaymentPct) / 100);
    const principal = Math.max(0, propertyPrice - downPayment);
    const monthlyRate = interestRate / 12 / 100;
    const months = tenureYears * 12;

    if (principal === 0 || months === 0) {
      return { downPayment, principal, monthlyEmi: 0, totalInterest: 0 };
    }

    if (monthlyRate === 0) {
      return {
        downPayment,
        principal,
        monthlyEmi: Math.round(principal / months),
        totalInterest: 0,
      };
    }

    const factor = Math.pow(1 + monthlyRate, months);
    const emi = Math.round((principal * monthlyRate * factor) / (factor - 1));
    const totalInterest = Math.max(0, emi * months - principal);

    return { downPayment, principal, monthlyEmi: emi, totalInterest };
  }, [propertyPrice, downPaymentPct, interestRate, tenureYears]);

  return (
    <div className="border border-[#E5E0D8] rounded-xl bg-[#F7F5F2] p-6 sm:p-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#6B6862]">Financing Estimate</p>
          <h3 className="font-display text-2xl font-medium text-[#18181B]">
            Monthly EMI Calculator
          </h3>
        </div>
        <div className="text-left sm:text-right">
          <span className="text-xs text-[#6B6862] block">Estimated Monthly EMI</span>
          <span className="text-2xl font-semibold text-[#18181B] tabular-nums">
            ₹{calculation.monthlyEmi.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-[#52525B] font-medium">Down Payment</span>
            <span className="font-medium text-[#18181B] tabular-nums">{downPaymentPct}%</span>
          </div>
          <input
            type="range"
            min="10"
            max="80"
            step="5"
            value={downPaymentPct}
            onChange={(e) => setDownPaymentPct(Number(e.target.value))}
            className="w-full accent-[#18181B]"
          />
          <div className="text-[11px] text-[#6B6862] tabular-nums">
            {formatINR(calculation.downPayment)}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-[#52525B] font-medium">Interest Rate</span>
            <span className="font-medium text-[#18181B] tabular-nums">{interestRate.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min="6.5"
            max="12"
            step="0.1"
            value={interestRate}
            onChange={(e) => setInterestRate(Number(e.target.value))}
            className="w-full accent-[#18181B]"
          />
          <div className="text-[11px] text-[#6B6862]">Indicative bank rate p.a.</div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-[#52525B] font-medium">Loan Tenure</span>
            <span className="font-medium text-[#18181B] tabular-nums">{tenureYears} Years</span>
          </div>
          <input
            type="range"
            min="5"
            max="30"
            step="1"
            value={tenureYears}
            onChange={(e) => setTenureYears(Number(e.target.value))}
            className="w-full accent-[#18181B]"
          />
          <div className="text-[11px] text-[#6B6862] tabular-nums">
            {tenureYears * 12} monthly instalments
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#E5E0D8] text-xs">
        <div>
          <span className="text-[#6B6862] block">Loan Principal</span>
          <span className="font-medium text-[#18181B] tabular-nums text-sm">
            {formatINR(calculation.principal)}
          </span>
        </div>
        <div>
          <span className="text-[#6B6862] block">Estimated Total Interest</span>
          <span className="font-medium text-[#18181B] tabular-nums text-sm">
            {formatINR(calculation.totalInterest)}
          </span>
        </div>
      </div>
    </div>
  );
}
