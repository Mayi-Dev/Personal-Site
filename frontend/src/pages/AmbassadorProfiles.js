import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Award, TrendingUp, Target, Download } from 'lucide-react';
import { getAmbassadors, getAmbassadorProfile } from '../utils/api';
import { formatCurrency, formatDate } from '../utils/dates';
import { exportToCSV, prepareAmbassadorProfileExport } from '../utils/export';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';

const AmbassadorProfiles = () => {
  const [ambassadors, setAmbassadors] = useState([]);
  const [selectedAmbassador, setSelectedAmbassador] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAmbassadors();
  }, []);

  useEffect(() => {
    if (selectedAmbassador) {
      fetchProfile(selectedAmbassador.ambassador_id);
    }
  }, [selectedAmbassador]);

  const fetchAmbassadors = async () => {
    try {
      const data = await getAmbassadors();
      setAmbassadors(data.filter(a => a.active));
      if (data.length > 0) {
        setSelectedAmbassador(data[0]);
      }
    } catch (error) {
      toast.error('Failed to load ambassadors');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProfile = async (ambassadorId) => {
    try {
      const data = await getAmbassadorProfile(ambassadorId);
      setProfileData(data);
    } catch (error) {
      toast.error('Failed to load profile');
      console.error(error);
    }
  };

  const chartData = profileData?.trends.map(t => ({
    week: new Date(t.week).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    value: t.value,
    bottles: t.bottles
  })) || [];

  const valueProgress = selectedAmbassador && profileData 
    ? (profileData.current_week_value / selectedAmbassador.target_value_weekly * 100)
    : 0;

  const bottlesProgress = selectedAmbassador && profileData
    ? (profileData.current_week_bottles / selectedAmbassador.target_bottles_weekly * 100)
    : 0;

  const handleExport = () => {
    if (!profileData || !selectedAmbassador) {
      toast.error('No data to export');
      return;
    }
    const exportData = prepareAmbassadorProfileExport(profileData, selectedAmbassador.name);
    exportToCSV(exportData, `${selectedAmbassador.name.replace(/\s/g, '_')}_profile`);
    toast.success('Profile exported successfully!');
  };

  return (
    <div className="min-h-screen p-8" data-testid="ambassador-profiles-page">
      {/* Header */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-outfit font-bold text-foreground mb-2" data-testid="profiles-title">
            Ambassador Profiles
          </h1>
          <p className="text-muted-foreground">Individual performance tracking</p>
        </div>
        
        {selectedAmbassador && (
          <Button 
            onClick={handleExport}
            data-testid="export-profile-button"
            variant="outline"
            className="border-white/10 hover:bg-background"
          >
            <Download size={16} className="mr-2" />
            Export CSV
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Ambassador List */}
        <div className="lg:col-span-1">
          <div className="bg-card p-4 rounded-lg border border-white/5">
            <h3 className="font-semibold text-foreground mb-4">Ambassadors</h3>
            <div className="space-y-2" data-testid="ambassador-list">
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : ambassadors.length === 0 ? (
                <p className="text-sm text-muted-foreground">No ambassadors found</p>
              ) : (
                ambassadors.map((ambassador) => (
                  <button
                    key={ambassador.ambassador_id}
                    data-testid={`select-ambassador-${ambassador.name.replace(/\s/g, '-').toLowerCase()}`}
                    onClick={() => setSelectedAmbassador(ambassador)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedAmbassador?.ambassador_id === ambassador.ambassador_id
                        ? 'bg-primary/10 text-primary border-l-4 border-primary'
                        : 'hover:bg-white/5 text-foreground'
                    }`}
                  >
                    <p className="font-medium text-sm">{ambassador.name}</p>
                    <p className="text-xs text-muted-foreground">{ambassador.role}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Profile Detail */}
        <div className="lg:col-span-3 space-y-6">
          {!selectedAmbassador ? (
            <div className="bg-card p-12 rounded-lg border border-white/5 text-center text-muted-foreground">
              Select an ambassador to view profile
            </div>
          ) : (
            <>
              {/* Profile Header */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card p-6 rounded-lg border border-white/5 card-hover"
                data-testid="profile-header"
              >
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h2 className="text-3xl font-outfit font-bold text-foreground">
                      {selectedAmbassador.name}
                    </h2>
                    <p className="text-muted-foreground mt-1">{selectedAmbassador.role}</p>
                  </div>
                  <Award className="text-primary" size={32} />
                </div>

                {/* Current Week KPIs */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-background/50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="text-primary" size={20} />
                      <p className="text-sm text-muted-foreground">This Week Value</p>
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {profileData ? formatCurrency(profileData.current_week_value) : '...'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Target: {formatCurrency(selectedAmbassador.target_value_weekly)}
                    </p>
                    <div className="mt-2 h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary transition-all"
                        style={{ width: `${Math.min(valueProgress, 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-background/50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Target className="text-primary" size={20} />
                      <p className="text-sm text-muted-foreground">This Week Bottles</p>
                    </div>
                    <p className="text-2xl font-bold text-foreground">
                      {profileData ? profileData.current_week_bottles : '...'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Target: {selectedAmbassador.target_bottles_weekly}
                    </p>
                    <div className="mt-2 h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary transition-all"
                        style={{ width: `${Math.min(bottlesProgress, 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-background/50 p-4 rounded-lg">
                    <p className="text-sm text-muted-foreground mb-2">Best Week</p>
                    {profileData?.best_week ? (
                      <>
                        <p className="text-2xl font-bold text-foreground">
                          {formatCurrency(profileData.best_week.value)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {formatDate(profileData.best_week.week)}
                        </p>
                        {profileData.best_week.shifts > 0 && (
                          <p className="text-xs text-primary mt-1">
                            {formatCurrency(profileData.best_week.value / profileData.best_week.shifts)}/shift
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-2xl font-bold text-foreground">N/A</p>
                    )}
                  </div>
                </div>

                {/* Efficiency Metrics */}
                {profileData?.current_week_shifts > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 pt-4 border-t border-white/5">
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-1">Shifts This Week</p>
                      <p className="text-xl font-bold text-primary">{profileData.current_week_shifts}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-1">Value per Shift</p>
                      <p className="text-xl font-bold text-foreground">
                        {formatCurrency(profileData.current_week_value / profileData.current_week_shifts)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground mb-1">Bottles per Shift</p>
                      <p className="text-xl font-bold text-foreground">
                        {(profileData.current_week_bottles / profileData.current_week_shifts).toFixed(1)}
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>

              {/* Schedule History */}
              {profileData?.schedule_history && profileData.schedule_history.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="bg-card p-6 rounded-lg border border-white/5 card-hover"
                  data-testid="schedule-history"
                >
                  <h3 className="text-xl font-outfit font-semibold text-foreground mb-6">
                    Schedule History
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {profileData.schedule_history.slice(0, 8).map((schedule) => (
                      <div 
                        key={schedule.schedule_id}
                        className="bg-background/50 p-4 rounded-lg text-center"
                      >
                        <p className="text-xs text-muted-foreground mb-2">
                          {formatDate(schedule.week_start_date)}
                        </p>
                        <p className="text-2xl font-bold text-primary">
                          {schedule.shifts_scheduled}
                        </p>
                        <p className="text-xs text-muted-foreground">shifts</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Trend Chart */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-card p-6 rounded-lg border border-white/5 card-hover"
                data-testid="profile-trend-chart"
              >
                <h3 className="text-xl font-outfit font-semibold text-foreground mb-6">
                  6-Week Performance Trend
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={chartData}>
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
                    <Line 
                      type="monotone" 
                      dataKey="value" 
                      stroke="#D4AF37" 
                      strokeWidth={2}
                      name="Value (ZAR)"
                      dot={{ fill: '#D4AF37', r: 4 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="bottles" 
                      stroke="#E2E8F0" 
                      strokeWidth={2}
                      name="Bottles"
                      dot={{ fill: '#E2E8F0', r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </motion.div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AmbassadorProfiles;