import axios from 'axios';
import { getAuthHeaders } from './auth';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth
export const login = async (username, password) => {
  const response = await axios.post(`${API}/auth/login`, { username, password });
  return response.data;
};

export const getMe = async () => {
  const response = await axios.get(`${API}/auth/me`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

// Ambassadors
export const getAmbassadors = async () => {
  const response = await axios.get(`${API}/ambassadors`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const createAmbassador = async (data) => {
  const response = await axios.post(`${API}/ambassadors`, data, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const updateAmbassador = async (ambassadorId, data) => {
  const response = await axios.put(`${API}/ambassadors/${ambassadorId}`, data, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const deleteAmbassador = async (ambassadorId) => {
  const response = await axios.delete(`${API}/ambassadors/${ambassadorId}`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

// Bottles
export const getBottles = async () => {
  const response = await axios.get(`${API}/bottles`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const createBottle = async (data) => {
  const response = await axios.post(`${API}/bottles`, data, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const updateBottle = async (bottleId, data) => {
  const response = await axios.put(`${API}/bottles/${bottleId}`, data, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const deleteBottle = async (bottleId) => {
  const response = await axios.delete(`${API}/bottles/${bottleId}`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

// Sales Entries
export const getSalesEntries = async (weekStartDate) => {
  const params = weekStartDate ? { week_start_date: weekStartDate } : {};
  const response = await axios.get(`${API}/sales-entries`, {
    headers: getAuthHeaders(),
    params
  });
  return response.data;
};

export const createSalesEntry = async (data) => {
  const response = await axios.post(`${API}/sales-entries`, data, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const createBulkSalesEntries = async (entries) => {
  const response = await axios.post(`${API}/sales-entries/bulk`, { entries }, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const deleteSalesEntry = async (entryId) => {
  const response = await axios.delete(`${API}/sales-entries/${entryId}`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

// Analytics
export const getOverviewAnalytics = async (weekStartDate) => {
  const response = await axios.get(`${API}/analytics/overview`, {
    headers: getAuthHeaders(),
    params: { week_start_date: weekStartDate }
  });
  return response.data;
};

export const getLeaderboard = async (weekStartDate, rankBy = 'value', scheduledOnly = false) => {
  const response = await axios.get(`${API}/analytics/leaderboard`, {
    headers: getAuthHeaders(),
    params: { week_start_date: weekStartDate, rank_by: rankBy, scheduled_only: scheduledOnly }
  });
  return response.data;
};

export const getTrends = async (weeks = 6) => {
  const response = await axios.get(`${API}/analytics/trends`, {
    headers: getAuthHeaders(),
    params: { weeks }
  });
  return response.data;
};

export const getAmbassadorProfile = async (ambassadorId) => {
  const response = await axios.get(`${API}/analytics/ambassador-profile/${ambassadorId}`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const getWeeklyComparison = async (weekStartDate) => {
  const response = await axios.get(`${API}/analytics/comparison`, {
    headers: getAuthHeaders(),
    params: { week_start_date: weekStartDate }
  });
  return response.data;
};

export const getAvailableWeeks = async () => {
  const response = await axios.get(`${API}/weeks`, {
    headers: getAuthHeaders()
  });
  return response.data;
};

// Schedules
export const getSchedules = async (weekStartDate, ambassadorId) => {
  const params = {};
  if (weekStartDate) params.week_start_date = weekStartDate;
  if (ambassadorId) params.ambassador_id = ambassadorId;
  
  const response = await axios.get(`${API}/schedules`, {
    headers: getAuthHeaders(),
    params
  });
  return response.data;
};

export const createSchedule = async (data) => {
  const response = await axios.post(`${API}/schedules`, data, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const createBulkSchedules = async (schedules) => {
  const response = await axios.post(`${API}/schedules/bulk`, schedules, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const updateSchedule = async (scheduleId, data) => {
  const response = await axios.put(`${API}/schedules/${scheduleId}`, data, {
    headers: getAuthHeaders()
  });
  return response.data;
};

export const deleteSchedule = async (scheduleId) => {
  const response = await axios.delete(`${API}/schedules/${scheduleId}`, {
    headers: getAuthHeaders()
  });
  return response.data;
};