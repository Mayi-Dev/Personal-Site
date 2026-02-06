import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Download } from 'lucide-react';
import { getLeaderboard } from '../utils/api';
import { getMondayOfWeek, formatCurrency, formatDate } from '../utils/dates';
import { exportToCSV } from '../utils/export';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const HistoricalComparison = () => {
  const [week1, setWeek1] = useState(getMondayOfWeek());
  const [week2, setWeek2] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    return getMondayOfWeek(date);
  });
  const [data1, setData1] = useState([]);
  const [data2, setData2] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchComparison();
  }, [week1, week2]);

  const fetchComparison = async () => {
    setLoading(true);
    try {
      const [leaderboard1, leaderboard2] = await Promise.all([
        getLeaderboard(week1, 'value', false),
        getLeaderboard(week2, 'value', false)
      ]);
      setData1(leaderboard1);
      setData2(leaderboard2);
    } catch (error) {
      toast.error('Failed to load comparison data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const comparisonData = data1.map(amb1 => {
    const amb2 = data2.find(a => a.ambassador_id === amb1.ambassador_id);
    const valueDelta = amb1.value_week - (amb2?.value_week || 0);
    const bottlesDelta = amb1.bottles_week - (amb2?.bottles_week || 0);
    
    return {
      name: amb1.name,
      week1Value: amb1.value_week,
      week2Value: amb2?.value_week || 0,
      week1Bottles: amb1.bottles_week,
      week2Bottles: amb2?.bottles_week || 0,
      valueDelta,
      bottlesDelta,
      valuePercent: amb2?.value_week ? ((valueDelta / amb2.value_week) * 100) : 0
    };
  });

  const chartData = comparisonData.map(d => ({
    name: d.name.split(' ')[0],
    [formatDate(week1)]: d.week1Value,
    [formatDate(week2)]: d.week2Value
  }));

  const handleExport = () => {
    const exportData = comparisonData.map(d => ({
      Ambassador: d.name,
      [`${formatDate(week1)} Value`]: d.week1Value,
      [`${formatDate(week1)} Bottles`]: d.week1Bottles,
      [`${formatDate(week2)} Value`]: d.week2Value,
      [`${formatDate(week2)} Bottles`]: d.week2Bottles,
      'Value Change': d.valueDelta,
      'Value Change %': Math.round(d.valuePercent),
      'Bottles Change': d.bottlesDelta
    }));
    exportToCSV(exportData, `historical_comparison`);
    toast.success('Comparison exported successfully!');
  };

  return (
    <div className="min-h-screen p-8" data-testid="historical-comparison-page">
      {/* Header */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-outfit font-bold text-foreground mb-2">
            Historical Comparison
          </h1>
          <p className="text-muted-foreground">Compare performance across any two weeks</p>
        </div>
        
        <Button 
          onClick={handleExport}
          data-testid="export-comparison-button"
          variant="outline"
          className="border-white/10 hover:bg-background"
        >
          <Download size={16} className="mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Week Selectors */}
      <div className="bg-card p-6 rounded-lg border border-white/5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">Week 1</label>
            <Select value={week1} onValueChange={setWeek1}>
              <SelectTrigger className="bg-background border-white/10" data-testid="week1-selector">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => {
                  const date = new Date();
                  date.setDate(date.getDate() - (i * 7));
                  const monday = getMondayOfWeek(date);
                  return (
                    <SelectItem key={monday} value={monday}>
                      Week of {formatDate(monday)}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">Week 2</label>
            <Select value={week2} onValueChange={setWeek2}>
              <SelectTrigger className="bg-background border-white/10" data-testid="week2-selector">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => {
                  const date = new Date();
                  date.setDate(date.getDate() - (i * 7));
                  const monday = getMondayOfWeek(date);
                  return (
                    <SelectItem key={monday} value={monday}>
                      Week of {formatDate(monday)}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Comparison Chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card p-6 rounded-lg border border-white/5 mb-6"
        data-testid="comparison-chart"
      >
        <h3 className="text-xl font-outfit font-semibold text-foreground mb-6">
          Value Comparison
        </h3>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="name" stroke="#64748B" />
            <YAxis stroke="#64748B" />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'hsl(220 15% 10%)', 
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px'
              }}
            />
            <Legend />
            <Bar dataKey={formatDate(week1)} fill="#D4AF37" name={`Week 1 (${formatDate(week1)})`} />
            <Bar dataKey={formatDate(week2)} fill="#64748B" name={`Week 2 (${formatDate(week2)})`} />
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      {/* Comparison Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-lg border border-white/5 overflow-hidden"
        data-testid="comparison-table"
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-background border-b border-white/5">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Ambassador</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Week 1 Value</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Week 2 Value</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Change</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Week 1 Bottles</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Week 2 Bottles</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-muted-foreground">
                    Loading...
                  </td>
                </tr>
              ) : comparisonData.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-muted-foreground">
                    No data available
                  </td>
                </tr>
              ) : (
                comparisonData.map((item) => (
                  <tr key={item.name} className="hover:bg-background/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-medium text-foreground">{item.name}</p>
                    </td>
                    <td className="px-6 py-4 text-right text-foreground">
                      {formatCurrency(item.week1Value)}
                    </td>
                    <td className="px-6 py-4 text-right text-foreground">
                      {formatCurrency(item.week2Value)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.valueDelta >= 0 ? (
                          <TrendingUp className="text-green-500" size={16} />
                        ) : (
                          <TrendingDown className="text-red-500" size={16} />
                        )}
                        <span className={item.valueDelta >= 0 ? 'text-green-500' : 'text-red-500'}>
                          {item.valueDelta >= 0 ? '+' : ''}{formatCurrency(item.valueDelta)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.valuePercent >= 0 ? '+' : ''}{Math.round(item.valuePercent)}%
                      </p>
                    </td>
                    <td className="px-6 py-4 text-right text-foreground">
                      {item.week1Bottles}
                    </td>
                    <td className="px-6 py-4 text-right text-foreground">
                      {item.week2Bottles}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.bottlesDelta >= 0 ? (
                          <TrendingUp className="text-green-500" size={16} />
                        ) : (
                          <TrendingDown className="text-red-500" size={16} />
                        )}
                        <span className={item.bottlesDelta >= 0 ? 'text-green-500' : 'text-red-500'}>
                          {item.bottlesDelta >= 0 ? '+' : ''}{item.bottlesDelta}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
};

export default HistoricalComparison;
