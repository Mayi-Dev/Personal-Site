export const getMondayOfWeek = (date = new Date()) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return monday.toISOString().split('T')[0];
};

export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatDate = (dateStr) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-ZA', { 
    day: '2-digit', 
    month: 'short', 
    year: 'numeric' 
  });
};

export const getLastNWeeks = (n = 6) => {
  const weeks = [];
  const today = new Date();
  const currentMonday = getMondayOfWeek(today);
  
  for (let i = 0; i < n; i++) {
    const monday = new Date(currentMonday);
    monday.setDate(monday.getDate() - (i * 7));
    weeks.push(monday.toISOString().split('T')[0]);
  }
  
  return weeks.reverse();
};