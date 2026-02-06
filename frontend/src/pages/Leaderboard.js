import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, TrendingUp, TrendingDown, Download } from 'lucide-react';
import { getLeaderboard } from '../utils/api';
import { getMondayOfWeek, formatCurrency } from '../utils/dates';
import { exportToCSV, prepareLeaderboardExport } from '../utils/export';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Input } from '../components/ui/input';
import { Switch } from '../components/ui/switch';
import { Label } from '../components/ui/label';
import { Progress } from '../components/ui/progress';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';

const Leaderboard = () => {
  const [selectedWeek, setSelectedWeek] = useState(getMondayOfWeek());
  const [rankBy, setRankBy] = useState('value');
  const [searchTerm, setSearchTerm] = useState('');
  const [scheduledOnly, setScheduledOnly] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard();
  }, [selectedWeek, rankBy, scheduledOnly]);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const data = await getLeaderboard(selectedWeek, rankBy, scheduledOnly);
      setLeaderboard(data);
    } catch (error) {
      toast.error('Failed to load leaderboard');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const filteredLeaderboard = leaderboard.filter(amb =>
    amb.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const scheduledAmbassadors = filteredLeaderboard.filter(amb => amb.is_scheduled);
  const unscheduledAmbassadors = filteredLeaderboard.filter(amb => !amb.is_scheduled);

  const getRankBadge = (rank) => {
    if (rank === 1) return 'bg-primary text-primary-foreground';
    if (rank === 2) return 'bg-gray-400 text-gray-900';
    if (rank === 3) return 'bg-amber-700 text-white';
    return 'bg-secondary text-secondary-foreground';
  };

  const handleExport = () => {
    const exportData = prepareLeaderboardExport(filteredLeaderboard);
    const weekLabel = new Date(selectedWeek).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    exportToCSV(exportData, `leaderboard_${weekLabel}`);
    toast.success('Leaderboard exported successfully!');
  };

  return (
    <div className="min-h-screen p-8" data-testid="leaderboard-page">
      {/* Header */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-outfit font-bold text-foreground mb-2" data-testid="leaderboard-title">
            Leaderboard
          </h1>
          <p className="text-muted-foreground">Ambassador rankings and performance</p>
        </div>
        
        <Button 
          onClick={handleExport}
          data-testid="export-leaderboard-button"
          variant="outline"
          className="border-white/10 hover:bg-background"
        >
          <Download size={16} className="mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-card p-6 rounded-lg border border-white/5 mb-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={20} />
              <Input
                placeholder="Search ambassadors..."
                data-testid="search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-background border-white/10"
              />
            </div>
          </div>

          <Select value={selectedWeek} onValueChange={setSelectedWeek}>
            <SelectTrigger className="w-48 bg-background border-white/10" data-testid="week-selector">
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

          <div className="flex items-center gap-3 bg-background px-4 py-2 rounded-lg">
            <Label htmlFor="rank-toggle" className="text-sm">
              {rankBy === 'value' ? 'By Value' : 'By Bottles'}
            </Label>
            <Switch
              id="rank-toggle"
              data-testid="rank-toggle"
              checked={rankBy === 'bottles'}
              onCheckedChange={(checked) => setRankBy(checked ? 'bottles' : 'value')}
            />
          </div>

          <div className="flex items-center gap-3 bg-background px-4 py-2 rounded-lg">
            <Label htmlFor="scheduled-toggle" className="text-sm">
              {scheduledOnly ? 'Scheduled Only' : 'All'}
            </Label>
            <Switch
              id="scheduled-toggle"
              data-testid="scheduled-toggle"
              checked={scheduledOnly}
              onCheckedChange={setScheduledOnly}
            />
          </div>
        </div>
      </div>

      {/* Leaderboard Table - Scheduled Ambassadors */}
      {!scheduledOnly && scheduledAmbassadors.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-lg border border-white/5 overflow-hidden mb-6"
          data-testid="scheduled-leaderboard"
        >
          <div className="px-6 py-4 bg-primary/10 border-b border-white/5">
            <h3 className="font-semibold text-foreground">Scheduled Ambassadors ({scheduledAmbassadors.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-background border-b border-white/5">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Rank</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Ambassador</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Role</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Shifts</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Bottles</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Value</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {scheduledAmbassadors.map((ambassador) => (
                  <tr 
                    key={ambassador.ambassador_id}
                    data-testid={`ambassador-row-${ambassador.rank}`}
                    className={`hover:bg-background/50 transition-colors ${
                      ambassador.rank <= 3 ? 'bg-primary/5' : ''
                    }`}
                  >
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center justify-center w-10 h-10 rounded-full font-bold text-sm ${
                        getRankBadge(ambassador.rank)
                      }`}>
                        {ambassador.rank}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-medium text-foreground">{ambassador.name}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-secondary text-secondary-foreground">
                        {ambassador.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <p className="font-medium text-primary">{ambassador.shifts_scheduled || 0}</p>
                      <p className="text-xs text-muted-foreground">shifts</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <p className="font-medium text-foreground">{ambassador.bottles_week}</p>
                      <p className="text-xs text-muted-foreground">of {ambassador.target_bottles_weekly}</p>
                      {ambassador.bottles_per_shift > 0 && (
                        <p className="text-xs text-primary">{ambassador.bottles_per_shift.toFixed(1)}/shift</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <p className="font-medium text-foreground">{formatCurrency(ambassador.value_week)}</p>
                      <p className="text-xs text-muted-foreground">{formatCurrency(ambassador.target_value_weekly)}</p>
                      {ambassador.value_per_shift > 0 && (
                        <p className="text-xs text-primary">{formatCurrency(ambassador.value_per_shift)}/shift</p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Progress 
                            value={Math.min(ambassador.value_progress, 100)} 
                            className="flex-1 h-2"
                          />
                          <span className="text-xs font-medium text-muted-foreground min-w-12 text-right">
                            {Math.round(ambassador.value_progress)}%
                          </span>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Leaderboard Table - Unscheduled Ambassadors */}
      {!scheduledOnly && unscheduledAmbassadors.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card rounded-lg border border-white/5 overflow-hidden"
          data-testid="unscheduled-leaderboard"
        >
          <div className="px-6 py-4 bg-muted border-b border-white/5">
            <h3 className="font-semibold text-muted-foreground">Not Scheduled This Week ({unscheduledAmbassadors.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-background border-b border-white/5">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Rank</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Ambassador</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Role</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Bottles</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Value</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {unscheduledAmbassadors.map((ambassador) => (
                  <tr 
                    key={ambassador.ambassador_id}
                    data-testid={`unscheduled-row-${ambassador.rank}`}
                    className="hover:bg-background/50 transition-colors opacity-60"
                  >
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-full font-bold text-sm bg-secondary text-secondary-foreground">
                        {ambassador.rank}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-medium text-foreground">{ambassador.name}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-secondary text-secondary-foreground">
                        {ambassador.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <p className="font-medium text-foreground">{ambassador.bottles_week}</p>
                      <p className="text-xs text-muted-foreground">of {ambassador.target_bottles_weekly}</p>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <p className="font-medium text-foreground">{formatCurrency(ambassador.value_week)}</p>
                      <p className="text-xs text-muted-foreground">{formatCurrency(ambassador.target_value_weekly)}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Progress 
                            value={Math.min(ambassador.value_progress, 100)} 
                            className="flex-1 h-2"
                          />
                          <span className="text-xs font-medium text-muted-foreground min-w-12 text-right">
                            {Math.round(ambassador.value_progress)}%
                          </span>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Single Leaderboard Table (when scheduled_only filter is on) */}
      {scheduledOnly && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-lg border border-white/5 overflow-hidden"
          data-testid="leaderboard-table"
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-background border-b border-white/5">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Rank</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Ambassador</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Role</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Shifts</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Bottles</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Value</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center text-muted-foreground">
                      Loading...
                    </td>
                  </tr>
                ) : filteredLeaderboard.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center text-muted-foreground">
                      No scheduled ambassadors found
                    </td>
                  </tr>
                ) : (
                  filteredLeaderboard.map((ambassador) => (
                    <tr 
                      key={ambassador.ambassador_id}
                      data-testid={`ambassador-row-${ambassador.rank}`}
                      className={`hover:bg-background/50 transition-colors ${
                        ambassador.rank <= 3 ? 'bg-primary/5' : ''
                      }`}
                    >
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center justify-center w-10 h-10 rounded-full font-bold text-sm ${
                          getRankBadge(ambassador.rank)
                        }`}>
                          {ambassador.rank}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-foreground">{ambassador.name}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-secondary text-secondary-foreground">
                          {ambassador.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <p className="font-medium text-primary">{ambassador.shifts_scheduled || 0}</p>
                        <p className="text-xs text-muted-foreground">shifts</p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <p className="font-medium text-foreground">{ambassador.bottles_week}</p>
                        <p className="text-xs text-muted-foreground">of {ambassador.target_bottles_weekly}</p>
                        {ambassador.bottles_per_shift > 0 && (
                          <p className="text-xs text-primary">{ambassador.bottles_per_shift.toFixed(1)}/shift</p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <p className="font-medium text-foreground">{formatCurrency(ambassador.value_week)}</p>
                        <p className="text-xs text-muted-foreground">{formatCurrency(ambassador.target_value_weekly)}</p>
                        {ambassador.value_per_shift > 0 && (
                          <p className="text-xs text-primary">{formatCurrency(ambassador.value_per_shift)}/shift</p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Progress 
                              value={Math.min(ambassador.value_progress, 100)} 
                              className="flex-1 h-2"
                            />
                            <span className="text-xs font-medium text-muted-foreground min-w-12 text-right">
                              {Math.round(ambassador.value_progress)}%
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Leaderboard;