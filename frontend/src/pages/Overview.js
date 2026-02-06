import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Package, Trophy, DollarSign } from 'lucide-react';
import { getOverviewAnalytics, getTrends, getLeaderboard } from '../utils/api';
import { getMondayOfWeek, formatCurrency } from '../utils/dates';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';

const KPICard = ({ title, value, icon: Icon, trend, loading }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-card p-6 rounded-lg border border-white/5 card-hover"
    data-testid={`kpi-card-${title.toLowerCase().replace(/\s/g, '-')}`}
  >
    <div className="flex items-center justify-between mb-4">
      <div className="p-3 rounded-lg bg-primary/10">
        <Icon className="text-primary" size={24} />
      </div>
      {trend && (
        <span className={`text-sm ${trend > 0 ? 'text-green-500' : 'text-red-500'}`}>
          {trend > 0 ? '+' : ''}{trend}%
        </span>
      )}
    </div>
    <p className="text-sm text-muted-foreground mb-1">{title}</p>
    <p className="text-3xl font-outfit font-bold text-foreground">
      {loading ? '...' : value}
    </p>
  </motion.div>
);

const Overview = () => {
  const [selectedWeek, setSelectedWeek] = useState(getMondayOfWeek());
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [selectedWeek]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [overviewData, trendsData, leaderboardData] = await Promise.all([
        getOverviewAnalytics(selectedWeek),
        getTrends(6),
        getLeaderboard(selectedWeek, 'value')
      ]);
      
      setOverview(overviewData);
      setTrends(trendsData);
      setLeaderboard(leaderboardData.slice(0, 3));
    } catch (error) {
      toast.error('Failed to load overview data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const chartData = trends.map(t => ({
    week: new Date(t.week).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    value: t.total_value,
    bottles: t.total_bottles
  }));

  return (
    <div className="min-h-screen p-8" data-testid="overview-page">
      {/* Header */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-outfit font-bold text-foreground mb-2" data-testid="overview-title">
            Performance Overview
          </h1>
          <p className="text-muted-foreground">Track your team's weekly performance</p>
        </div>
        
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <KPICard
          title="Total Rand Value"
          value={overview ? formatCurrency(overview.total_value) : '...'}
          icon={DollarSign}
          loading={loading}
        />
        <KPICard
          title="Total Bottles"
          value={overview ? overview.total_bottles : '...'}
          icon={Package}
          loading={loading}
        />
        <KPICard
          title="Top Ambassador"
          value={overview?.top_ambassador?.name || 'N/A'}
          icon={Trophy}
          loading={loading}
        />
        <KPICard
          title="Avg Rand per Bottle"
          value={overview ? formatCurrency(overview.avg_value_per_bottle) : '...'}
          icon={TrendingUp}
          loading={loading}
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trends Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-2 bg-card p-6 rounded-lg border border-white/5 card-hover"
          data-testid="trends-chart"
        >
          <h3 className="text-xl font-outfit font-semibold text-foreground mb-6">
            6-Week Trend
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#D4AF37" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorBottles" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E2E8F0" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#E2E8F0" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="week" stroke="#64748B" />
              <YAxis stroke="#64748B" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(220 15% 10%)', 
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px'
                }}
              />
              <Legend />
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke="#D4AF37" 
                fillOpacity={1} 
                fill="url(#colorValue)"
                name="Total Value (ZAR)"
              />
              <Area 
                type="monotone" 
                dataKey="bottles" 
                stroke="#E2E8F0" 
                fillOpacity={1} 
                fill="url(#colorBottles)"
                name="Total Bottles"
              />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Mini Leaderboard */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-card p-6 rounded-lg border border-white/5 card-hover"
          data-testid="mini-leaderboard"
        >
          <h3 className="text-xl font-outfit font-semibold text-foreground mb-6">
            Top 3 This Week
          </h3>
          <div className="space-y-4">
            {leaderboard.map((ambassador, index) => (
              <div 
                key={ambassador.ambassador_id}
                data-testid={`leaderboard-item-${index + 1}`}
                className="flex items-center gap-3 p-3 rounded-lg bg-background/50"
              >
                <div className={`w-8 h-8 flex items-center justify-center rounded-full font-bold ${
                  index === 0 ? 'bg-primary text-primary-foreground' :
                  index === 1 ? 'bg-gray-400 text-gray-900' :
                  'bg-amber-700 text-white'
                }`}>
                  {index + 1}
                </div>
                <div className="flex-1">
                  <p className="font-medium text-foreground">{ambassador.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatCurrency(ambassador.value_week)}
                  </p>
                </div>
                <Trophy 
                  size={16} 
                  className={index === 0 ? 'text-primary' : 'text-muted-foreground'}
                />
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Overview;
