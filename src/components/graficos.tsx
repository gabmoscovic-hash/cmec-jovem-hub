"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Série única por gráfico (sem eixo duplo): cor de destaque validada (#c94f83, contraste ≥ 3:1). */
const COR = "#c94f83";

export type Ponto = { rotulo: string; valor: number };

export function GraficoBarras({ titulo, dados, unidade, horizontal = false, altura = 220 }:
  { titulo: string; dados: Ponto[]; unidade: string; horizontal?: boolean; altura?: number }) {
  const temDados = dados.some((d) => d.valor > 0);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-[13px] font-medium text-tinta-suave">{titulo}</figcaption>
      {!temDados ? (
        <div className="grid place-items-center rounded-lg border border-dashed border-linha-forte text-center text-sm text-tinta-fraca" style={{ height: altura }}>
          <p className="max-w-[240px] px-4">Ainda não há registros suficientes para este gráfico.</p>
        </div>
      ) : (
        <>
          <div style={{ height: horizontal ? Math.max(altura, dados.length * 34) : altura }} aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dados} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 12, bottom: 0, left: horizontal ? 8 : -16 }} barCategoryGap={horizontal ? 6 : "25%"}>
                <CartesianGrid stroke="#ebe6e3" vertical={horizontal} horizontal={!horizontal} />
                {horizontal ? (
                  <>
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#8a858d" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="rotulo" width={130} tick={{ fontSize: 12, fill: "#5f5b63" }} axisLine={false} tickLine={false} />
                  </>
                ) : (
                  <>
                    <XAxis dataKey="rotulo" tick={{ fontSize: 12, fill: "#8a858d" }} axisLine={{ stroke: "#d9d2ce" }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#8a858d" }} axisLine={false} tickLine={false} />
                  </>
                )}
                <Tooltip cursor={{ fill: "#fdf3f7" }} formatter={(v) => [`${v} ${unidade}`, ""]} separator=""
                  contentStyle={{ borderRadius: 8, border: "1px solid #ebe6e3", fontSize: 13 }} />
                <Bar dataKey="valor" fill={COR} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-1 text-xs text-tinta-fraca">
            <summary className="cursor-pointer">Ver em tabela</summary>
            <table className="mt-1 w-full">
              <tbody>{dados.map((d) => <tr key={d.rotulo}><td className="py-0.5">{d.rotulo}</td><td className="py-0.5 text-right tabular-nums">{d.valor}</td></tr>)}</tbody>
            </table>
          </details>
        </>
      )}
    </figure>
  );
}
