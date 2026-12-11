import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

export default function PieResults({ rows, size }) {
  const data = rows.map((r) => ({ name: r.label, value: r.count, color: r.color }));
  const hasVotes = data.some((d) => d.value > 0);
  return (
    <div style={{ height: size === 'lg' ? '55vh' : 300 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={hasVotes ? data : [{ name: 'No votes yet', value: 1, color: '#E2E8F0' }]}
            dataKey="value"
            nameKey="name"
            innerRadius="45%"
            outerRadius="80%"
            paddingAngle={2}
            animationDuration={500}
            label={hasVotes ? ({ percent }) => (percent > 0.04 ? `${Math.round(percent * 100)}%` : '') : false}
          >
            {(hasVotes ? data : [{ color: '#E2E8F0' }]).map((d, i) => (
              <Cell key={i} fill={d.color} stroke="#fff" strokeWidth={3} />
            ))}
          </Pie>
          {hasVotes && <Tooltip />}
          <Legend wrapperStyle={{ fontSize: size === 'lg' ? 22 : 13, fontWeight: 600 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
