import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

export default function PieResults({ rows, size, dark }) {
  const data = rows.map((r) => ({ name: r.label, value: r.count, color: r.color }));
  const hasVotes = data.some((d) => d.value > 0);
  const empty = [{ name: 'No votes yet', value: 1, color: dark ? 'rgba(255,255,255,.12)' : '#EDE9FE' }];
  return (
    <div style={{ height: size === 'lg' ? '55vh' : 300 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <defs>
            {data.map((d, i) => (
              <radialGradient key={i} id={`pie-g-${i}`} cx="50%" cy="50%" r="70%">
                <stop offset="30%" stopColor={d.color} stopOpacity={0.75} />
                <stop offset="100%" stopColor={d.color} stopOpacity={1} />
              </radialGradient>
            ))}
          </defs>
          <Pie
            data={hasVotes ? data : empty}
            dataKey="value"
            nameKey="name"
            innerRadius="48%"
            outerRadius="82%"
            paddingAngle={3}
            cornerRadius={10}
            animationDuration={700}
            label={hasVotes ? ({ percent }) => (percent > 0.04 ? `${Math.round(percent * 100)}%` : '') : false}
          >
            {(hasVotes ? data : empty).map((d, i) => (
              <Cell key={i} fill={hasVotes ? `url(#pie-g-${i})` : d.color} stroke={dark ? '#0D0B26' : '#fff'} strokeWidth={3} />
            ))}
          </Pie>
          {hasVotes && <Tooltip contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 10px 30px rgba(76,29,149,.2)' }} />}
          <Legend wrapperStyle={{ fontSize: size === 'lg' ? 22 : 13, fontWeight: 700, color: dark ? '#fff' : '#0B0A1F' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
