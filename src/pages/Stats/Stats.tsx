import React, { useEffect, useState } from "react";
import { getInsights } from "../../services/services";

const naira = (v: number | string | null | undefined) =>
  "₦" + Number(v || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 });

const fmtShort = (v: number) =>
  Math.abs(v) >= 1e6
    ? (v / 1e6).toFixed(1).replace(/\.0$/, "") + "m"
    : Math.abs(v) >= 1e3
      ? (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k"
      : String(Math.round(v * 10) / 10);

function EarningsLineChart({ daily }: { daily: Array<{ _id: string; v: number }> }) {
  const W = 640;
  const H = 220;
  const L = 50;
  const Rr = 70;
  const T = 14;
  const B = 28;

  let cum = 0;
  const points = daily.map((d) => {
    cum += Number(d.v || 0);
    return {
      label: new Date(d._id).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      value: cum,
    };
  });

  const n = points.length;
  const mx = Math.max(1, ...points.map((p) => p.value)) * 1.08;
  const x = (i: number) => L + (W - L - Rr) * (n === 1 ? 0.5 : i / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / mx);
  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" ");
  const last = points[n - 1];
  const step = Math.max(1, Math.ceil(n / 6));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label="Cumulative earnings chart"
      style={{ display: "block" }}
    >
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const v = mx * f;
        return (
          <g key={f}>
            <line x1={L} x2={W - Rr} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text
              x={L - 6}
              y={y(v) + 4}
              fontSize="11"
              textAnchor="end"
              fill="var(--mute)"
            >
              ₦{fmtShort(v)}
            </text>
          </g>
        );
      })}
      {points.map((p, i) =>
        i % step === 0 || i === n - 1 ? (
          <text
            key={i}
            x={x(i)}
            y={H - 6}
            fontSize="11"
            textAnchor="middle"
            fill="var(--mute)"
          >
            {p.label}
          </text>
        ) : null
      )}
      <path d={path} fill="none" stroke="var(--act)" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx={x(n - 1)} cy={y(last.value)} r="3.5" fill="var(--act)" />
      <text
        x={x(n - 1) + 8}
        y={y(last.value) + 4}
        fontSize="12"
        fontWeight="600"
        fill="var(--act)"
      >
        Total
      </text>
    </svg>
  );
}

/** Earnings over time, by work type, and approval rate — 1:1 prototype layout. */
export default function Stats() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setData(null);
    setError("");
    getInsights(days)
      .then((r) => setData(r.data?.data))
      .catch((e) =>
        setError(e?.response?.data?.message || "Couldn't load your stats.")
      );
  }, [days]);

  const maxCat = data?.by_type?.length
    ? Math.max(1, ...data.by_type.map((b: any) => Number(b.earned || 0)))
    : 1;

  return (
    <div>
      <div className="ph">
        <div>
          <h1>My stats</h1>
          <p>How your hustle is going.</p>
        </div>
        <select
          className="dh-inp"
          style={{ maxWidth: 160 }}
          aria-label="Period"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          {[
            [7, "Last 7 days"],
            [30, "Last 30 days"],
            [90, "Last 90 days"],
          ].map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="note bad">{error}</div>}
      {!data && !error && <div className="dh-card dh-empty">Loading…</div>}

      {data && (
        <>
          {/* Exact prototype 4-KPI grid */}
          <div className="dh-grid g4" style={{ marginBottom: 14 }}>
            <div className="dh-card kpi">
              <small>Earned in {days} days</small>
              <b>{naira(data.earned)}</b>
            </div>
            <div className="dh-card kpi">
              <small>Approval rate</small>
              <b>
                {data.approval_rate === null ? "–" : `${data.approval_rate}%`}
              </b>
              <span>{data.reviewed} reviewed</span>
            </div>
            <div className="dh-card kpi">
              <small>Tasks reviewed</small>
              <b>{data.reviewed}</b>
            </div>
            <div className="dh-card kpi">
              <small>Your level</small>
              <b>{data.level?.name || "Starter"}</b>
              <span>
                {data.level?.next
                  ? `${data.level.next.approved_needed || 0} more to ${data.level.next.name}`
                  : "Keep your approval rate high"}
              </span>
            </div>
          </div>

          {/* Prototype SVG line chart */}
          <div className="dh-card" style={{ marginBottom: 14 }}>
            <h2>Earnings over {days} days</h2>
            {data.daily?.length ? (
              <EarningsLineChart daily={data.daily} />
            ) : (
              <p className="dh-mute" style={{ margin: 0 }}>
                No earnings in this period yet.
              </p>
            )}
          </div>

          {/* Prototype 2-column breakdown + record */}
          <div className="dh-grid g2">
            <div className="dh-card">
              <h2>Where your money comes from</h2>
              {data.by_type?.length ? (
                <div className="bars">
                  {data.by_type.map((b: any) => (
                    <div key={b.category}>
                      <span>{b.category}</span>
                      <span className="t">
                        <i
                          className="rd"
                          style={{
                            width: `${Math.max(3, (Number(b.earned || 0) / maxCat) * 100)}%`,
                          }}
                        />
                      </span>
                      <b>{naira(b.earned)}</b>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="dh-mute" style={{ margin: 0 }}>
                  Complete tasks to see this.
                </p>
              )}
            </div>

            <div className="dh-card">
              <h2>Your record</h2>
              <dl className="dl dl-end">
                <dt>Level</dt>
                <dd>{data.level?.name || "Starter"}</dd>
                <dt>Tasks reviewed</dt>
                <dd>{data.reviewed}</dd>
                <dt>Approval rate</dt>
                <dd>
                  {data.approval_rate === null ? "–" : `${data.approval_rate}%`}
                </dd>
                <dt>Total earned</dt>
                <dd>{naira(data.earned)}</dd>
              </dl>
              <p className="dh-sm dh-mute" style={{ margin: "12px 0 0" }}>
                Keep your approval rate above 85% to unlock skilled, better-paid work.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
