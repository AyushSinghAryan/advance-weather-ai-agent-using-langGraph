import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null;

    return (
        <div
            style={{
                background: 'rgba(15, 15, 42, 0.95)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '10px',
                padding: '12px 16px',
                backdropFilter: 'blur(12px)',
            }}
        >
            <p style={{ color: '#a0a0c0', fontSize: '0.8rem', marginBottom: 6 }}>{label}</p>
            {payload.map((entry, i) => (
                <p key={i} style={{ color: entry.color, fontSize: '0.9rem', fontWeight: 600 }}>
                    {entry.name}: {entry.value}°C
                </p>
            ))}
        </div>
    );
}

export default function ForecastChart({ data }) {
    if (!data || data.length === 0) return null;

    const chartData = data.map((day) => ({
        name: new Date(day.date + 'T12:00:00').toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
        }),
        High: day.tempMax,
        Low: day.tempMin,
        Avg: day.tempAvg,
    }));

    return (
        <div className="glass-card forecast-chart-container" id="forecast-chart">
            <div className="forecast-chart-title">Temperature Trend</div>
            <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                        <linearGradient id="highGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f87171" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#f87171" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="lowGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.06)"
                        vertical={false}
                    />
                    <XAxis
                        dataKey="name"
                        tick={{ fill: '#6a6a8a', fontSize: 12 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.06)' }}
                        tickLine={false}
                    />
                    <YAxis
                        tick={{ fill: '#6a6a8a', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        unit="°"
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                        type="monotone"
                        dataKey="High"
                        stroke="#f87171"
                        strokeWidth={2}
                        fill="url(#highGrad)"
                        dot={{ r: 4, fill: '#f87171', strokeWidth: 0 }}
                        activeDot={{ r: 6, stroke: '#f87171', strokeWidth: 2, fill: '#0a0a1a' }}
                    />
                    <Area
                        type="monotone"
                        dataKey="Low"
                        stroke="#60a5fa"
                        strokeWidth={2}
                        fill="url(#lowGrad)"
                        dot={{ r: 4, fill: '#60a5fa', strokeWidth: 0 }}
                        activeDot={{ r: 6, stroke: '#60a5fa', strokeWidth: 2, fill: '#0a0a1a' }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
