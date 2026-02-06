export const exportToCSV = (data, filename) => {
  if (!data || data.length === 0) {
    console.error('No data to export');
    return;
  }

  // Get headers from first object
  const headers = Object.keys(data[0]);
  
  // Create CSV content
  let csvContent = headers.join(',') + '\n';
  
  data.forEach(row => {
    const values = headers.map(header => {
      const value = row[header];
      // Handle values with commas or quotes
      if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    });
    csvContent += values.join(',') + '\n';
  });

  // Create blob and download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

export const prepareLeaderboardExport = (leaderboard) => {
  return leaderboard.map(amb => ({
    Rank: amb.rank,
    Name: amb.name,
    Role: amb.role,
    'Bottles This Week': amb.bottles_week,
    'Target Bottles': amb.target_bottles_weekly,
    'Bottles Progress %': Math.round(amb.bottles_progress),
    'Value This Week (ZAR)': amb.value_week,
    'Target Value (ZAR)': amb.target_value_weekly,
    'Value Progress %': Math.round(amb.value_progress),
    'Shifts Scheduled': amb.shifts_scheduled || 0,
    'Value per Shift': amb.value_per_shift ? Math.round(amb.value_per_shift) : 0,
    'Bottles per Shift': amb.bottles_per_shift ? amb.bottles_per_shift.toFixed(1) : 0,
  }));
};

export const prepareComparisonExport = (comparison) => {
  return comparison.map(amb => ({
    Name: amb.name,
    'Current Week Value (ZAR)': amb.current_week.value,
    'Current Week Bottles': amb.current_week.bottles,
    'Previous Week Value (ZAR)': amb.previous_week.value,
    'Previous Week Bottles': amb.previous_week.bottles,
    'Value Change (ZAR)': amb.value_delta,
    'Value Change %': Math.round(amb.value_percent_change),
    'Bottles Change': amb.bottles_delta,
    'Bottles Change %': Math.round(amb.bottles_percent_change),
    'Needs Attention': amb.needs_attention ? 'Yes' : 'No',
  }));
};

export const prepareAmbassadorProfileExport = (profileData, ambassadorName) => {
  if (!profileData || !profileData.trends) return [];
  
  return profileData.trends.map(trend => ({
    Week: trend.week,
    'Value (ZAR)': trend.value,
    Bottles: trend.bottles,
    Shifts: trend.shifts || 0,
    'Value per Shift': trend.value_per_shift ? Math.round(trend.value_per_shift) : 0,
    'Bottles per Shift': trend.bottles_per_shift ? trend.bottles_per_shift.toFixed(1) : 0,
  }));
};