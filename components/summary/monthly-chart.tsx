"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { formatCurrency } from "@/lib/utils";

type DataPoint = { label: string; collected: number; invoiced: number };

export function MonthlyChart({ data, currency }: { data: DataPoint[]; currency: string }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} barGap={4} barCategoryGap="30%">
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e3e0" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: "#424844" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#424844" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
        />
        <Tooltip
          formatter={(value: number) => formatCurrency(value, currency)}
          contentStyle={{
            background: "#fff",
            border: "1px solid #c1c8c3",
            borderRadius: "12px",
            fontSize: "12px",
            fontFamily: "Inter, sans-serif",
          }}
          cursor={{ fill: "#f4f4f1" }}
        />
        <Bar dataKey="invoiced" fill="#c8ead8" radius={[4, 4, 0, 0]} name="Invoiced" />
        <Bar dataKey="collected" fill="#163428" radius={[4, 4, 0, 0]} name="Collected" />
      </BarChart>
    </ResponsiveContainer>
  );
}
