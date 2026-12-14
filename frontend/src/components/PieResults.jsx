import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

export default function PieResults({ rows, size, dark }) {
  const data = rows.map((r) => ({ name: `${r.tag}. ${r.label}`, value: r.count, color: r.color }));
  const hasVotes = data.some((d) => d.value > 0);
  const empty = [{ name: 'No votes yet', value: 1, color: dark ? 'rgba(245,242,234,.08)' : 'rgba(24,27,23,.06)' }];
  const shown = hasVotes ? data : empty;
  return (
    <div style={{ height: size === 'lg' ? '55vh' : 300 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={shown}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="84%"
            paddingAngle={2}
            cornerRadius={8}
            animationDuration={800}
            stroke="none"
            label={hasVotes ? ({ percent }) => (percent > 0.05 ? `${Math.round(percent * 100)}%` : '') : false}
          >
            {shown.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
          {hasVotes && <Tooltip contentStyle={{ borderRadius: 14, border: 'none', background: '#181B17', color: '#F5F2EA' }} itemStyle={{ color: '#F5F2EA' }} />}
          <Legend iconType="circle" wrapperStyle={{ fontSize: size === 'lg' ? 20 : 13, fontWeight: 500, color: dark ? '#F5F2EA' : '#181B17' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
