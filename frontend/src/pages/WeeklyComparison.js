import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, AlertCircle, Award, Download } from 'lucide-react';
import { getWeeklyComparison } from '../utils/api';
import { getMondayOfWeek, formatCurrency } from '../utils/dates';
import { exportToCSV, prepareComparisonExport } from '../utils/export';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const WeeklyComparison = () => {
  const [selectedWeek, setSelectedWeek] = useState(getMondayOfWeek());
  const [comparisonData, setComparisonData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchComparison();
  }, [selectedWeek]);

  const fetchComparison = async () => {
    setLoading(true);
    try {
      const data = await getWeeklyComparison(selectedWeek);
      setComparisonData(data);
    } catch (error) {
      toast.error('Failed to load comparison data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const chartData = comparisonData?.comparison.map(amb => ({
    name: amb.name.split(' ')[0],
    thisWeek: amb.current_week.value,
    lastWeek: amb.previous_week.value
  })) || [];

  const handleExport = () => {
    if (!comparisonData?.comparison) {
      toast.error('No data to export');
      return;
    }
    const exportData = prepareComparisonExport(comparisonData.comparison);
    exportToCSV(exportData, `weekly_comparison`);
    toast.success('Comparison exported successfully!');
  };

  return (
    <div className="min-h-screen p-8" data-testid="comparison-page">
      {/* Header */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-outfit font-bold text-foreground mb-2" data-testid="comparison-title">
            Weekly Comparison
          </h1>
          <p className="text-muted-foreground">Week-over-week performance analysis</p>
        </div>

        <div className="flex items-center gap-4">
          <Button 
            onClick={handleExport}
            data-testid="export-comparison-button"
            variant="outline"
            className="border-white/10 hover:bg-background"
          >
            <Download size={16} className="mr-2" />
            Export CSV
          </Button>
          
          <Select value={selectedWeek} onValueChange={setSelectedWeek}>
            <SelectTrigger className="w-48 bg-card border-white/10" data-testid="week-selector">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 8 }, (_, i) => {
                const date = new Date();
                date.setDate(date.getDate() - (i * 7));
                const monday = getMondayOfWeek(date);
                return (
                  <SelectItem key={monday} value={monday}>
                    Week of {new Date(monday).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Most Improved Banner */}
      {comparisonData?.most_improved && comparisonData.most_improved.value_delta > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-primary/10 border border-primary/30 rounded-lg p-6 mb-6"
          data-testid="most-improved-banner"
        >
          <div className="flex items-center gap-4">
            <Award className="text-primary" size={32} />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-primary">Most Improved</h3>
              <p className="text-foreground">
                <span className="font-bold">{comparisonData.most_improved.name}</span> showed the biggest improvement with 
                <span className="font-bold"> {formatCurrency(comparisonData.most_improved.value_delta)}</span> increase!
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Comparison Chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card p-6 rounded-lg border border-white/5 mb-6 card-hover"
        data-testid="comparison-chart"
      >
        <h3 className="text-xl font-outfit font-semibold text-foreground mb-6">
          Performance Comparison
        </h3>
        <ResponsiveContainer width="100%" height={300}>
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
            <Bar dataKey="thisWeek" fill="#D4AF37" name="This Week (ZAR)" />
            <Bar dataKey="lastWeek" fill="#64748B" name="Last Week (ZAR)" />
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      {/* Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            Loading comparison data...
          </div>
        ) : comparisonData?.comparison.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No comparison data available
          </div>
        ) : (
          comparisonData?.comparison.map((ambassador) => (
            <motion.div
              key={ambassador.ambassador_id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              data-testid={`comparison-card-${ambassador.name.replace(/\s/g, '-').toLowerCase()}`}
              className={`bg-card p-6 rounded-lg border card-hover ${
                ambassador.needs_attention 
                  ? 'border-destructive/50 bg-destructive/5' 
                  : 'border-white/5'
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-foreground text-lg">{ambassador.name}</h3>
                  {ambassador.needs_attention && (
                    <div className="flex items-center gap-1 mt-1 text-destructive text-sm">
                      <AlertCircle size={14} />
                      <span>Needs Attention</span>
                    </div>
                  )}
                </div>
                <div className="text-right">
                  {ambassador.value_delta >= 0 ? (
                    <TrendingUp className="text-green-500" size={24} />
                  ) : (
                    <TrendingDown className="text-red-500" size={24} />
                  )}
                </div>
              </div>

              {/* Stats */}
              <div className="space-y-4">
                {/* Value */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm text-muted-foreground">Value</span>
                    <span className={`text-sm font-medium ${
                      ambassador.value_delta >= 0 ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {ambassador.value_delta >= 0 ? '+' : ''}
                      {formatCurrency(ambassador.value_delta)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">This week:</span>
                    <span className="font-medium text-foreground">
                      {formatCurrency(ambassador.current_week.value)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Last week:</span>
                    <span className="text-muted-foreground">
                      {formatCurrency(ambassador.previous_week.value)}
                    </span>
                  </div>
                </div>

                {/* Bottles */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm text-muted-foreground">Bottles</span>
                    <span className={`text-sm font-medium ${
                      ambassador.bottles_delta >= 0 ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {ambassador.bottles_delta >= 0 ? '+' : ''}
                      {ambassador.bottles_delta}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">This week:</span>
                    <span className="font-medium text-foreground">
                      {ambassador.current_week.bottles}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Last week:</span>
                    <span className="text-muted-foreground">
                      {ambassador.previous_week.bottles}
                    </span>
                  </div>
                </div>

                {/* Percentage Change */}
                <div className="pt-4 border-t border-white/5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Change:</span>
                    <span className={`font-medium ${
                      ambassador.value_percent_change >= 0 ? 'text-green-500' : 'text-red-500'
                    }`}>
                      {ambassador.value_percent_change >= 0 ? '+' : ''}
                      {Math.round(ambassador.value_percent_change)}%
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default WeeklyComparison;