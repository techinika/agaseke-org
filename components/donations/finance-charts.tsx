'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/empty-state';
import { Transaction } from '@/types/transaction';
import { CURRENCY } from '@/lib/constants';
import { format, startOfMonth } from 'date-fns';

interface FinanceChartsProps {
  transactions: Transaction[];
  brandColor?: string | null;
}

export function FinanceCharts({ transactions, brandColor }: FinanceChartsProps) {
  const accent = brandColor || '#FF0000';
  const pieColors = [accent, '#16a34a'];

  const monthlyData = useMemo(() => {
    const byMonth = new Map<number, { ts: number; month: string; membership: number; donation: number }>();
    transactions.forEach((txn) => {
      if (txn.status !== 'completed' || txn.type === 'subscription' || !txn.createdAt?.toDate) return;
      const monthDate = startOfMonth(txn.createdAt.toDate());
      const ts = monthDate.getTime();
      const existing = byMonth.get(ts) ?? {
        ts,
        month: format(monthDate, 'MMM yyyy'),
        membership: 0,
        donation: 0,
      };
      const value = txn.orgReceives ?? txn.amount;
      if (txn.type === 'membership') {
        existing.membership = Math.round((existing.membership + value) * 100) / 100;
      } else if (txn.type === 'donation') {
        existing.donation = Math.round((existing.donation + value) * 100) / 100;
      }
      byMonth.set(ts, existing);
    });
    return Array.from(byMonth.values())
      .sort((a, b) => a.ts - b.ts)
      .slice(-6);
  }, [transactions]);

  const typeData = useMemo(() => {
    const membership = transactions
      .filter((t) => t.status === 'completed' && t.type === 'membership')
      .reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0);
    const donation = transactions
      .filter((t) => t.status === 'completed' && t.type === 'donation')
      .reduce((sum, t) => sum + (t.orgReceives ?? t.amount), 0);
    return [
      { name: 'Memberships', value: Math.round(membership * 100) / 100 },
      { name: 'Donations', value: Math.round(donation * 100) / 100 },
    ];
  }, [transactions]);

  const hasSettledData = typeData[0].value > 0 || typeData[1].value > 0;

  if (!hasSettledData) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No settled transaction charts yet"
        description="Monthly revenue and contribution breakdowns appear automatically once your first member or donor payments settle."
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Net Revenue by Month</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" className="text-xs" tick={{ fontSize: 12 }} />
                <YAxis className="text-xs" tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value: number) => [`${value.toLocaleString()} ${CURRENCY}`, undefined]}
                />
                <Bar dataKey="membership" name="Memberships" fill={accent} radius={[4, 4, 0, 0]} />
                <Bar dataKey="donation" name="Donations" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg">Revenue by Type</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {typeData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={pieColors[index]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => [`${value.toLocaleString()} ${CURRENCY}`, undefined]}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
