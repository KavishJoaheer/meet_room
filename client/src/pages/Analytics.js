import React, { useState, useEffect } from 'react';
import { format, subDays } from 'date-fns';
import { getDashboardAnalytics } from '../services/api';
import './Analytics.css';

function Analytics() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd')
  });

  useEffect(() => {
    loadAnalytics();
  }, [dateRange]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const response = await getDashboardAnalytics(dateRange.startDate, dateRange.endDate);
      setAnalytics(response.data);
    } catch (error) {
      console.error('Error loading analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading analytics...</div>;
  }

  if (!analytics) {
    return <div className="error">Failed to load analytics</div>;
  }

  return (
    <div className="analytics-page">
      <div className="analytics-header">
        <h2>Analytics Dashboard</h2>
        <div className="date-range-selector">
          <label>Date Range:</label>
          <input
            type="date"
            value={dateRange.startDate}
            onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
          />
          <span>to</span>
          <input
            type="date"
            value={dateRange.endDate}
            onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
          />
        </div>
      </div>

      <div className="analytics-overview">
        <div className="overview-card">
          <div className="overview-value">{analytics.totalRooms}</div>
          <div className="overview-label">Total Rooms</div>
        </div>
        <div className="overview-card">
          <div className="overview-value">{analytics.activeRooms}</div>
          <div className="overview-label">Active Today</div>
        </div>
        <div className="overview-card">
          <div className="overview-value">{analytics.occupiedRooms}</div>
          <div className="overview-label">Currently Occupied</div>
        </div>
        <div className="overview-card">
          <div className="overview-value">{analytics.cancellationRate}%</div>
          <div className="overview-label">Cancellation Rate</div>
        </div>
      </div>

      <div className="analytics-section">
        <h3>Room Utilization</h3>
        <div className="utilization-grid">
          {analytics.roomUtilization.map(room => (
            <div key={room.roomId} className="utilization-card">
              <div className="utilization-header">
                <h4>{room.roomName}</h4>
                <div className="utilization-rate">{room.utilizationRate}%</div>
              </div>
              <div className="utilization-stats">
                <div className="stat">
                  <span className="stat-label">Total Bookings:</span>
                  <span className="stat-value">{room.totalBookings}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Used:</span>
                  <span className="stat-value">{room.usedCount}</span>
                </div>
                <div className="stat">
                  <span className="stat-label">Cancelled:</span>
                  <span className="stat-value">{room.cancelledCount}</span>
                </div>
              </div>
              <div className="utilization-bar">
                <div
                  className="utilization-fill"
                  style={{ width: `${room.utilizationRate}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="analytics-section">
        <h3>Peak Usage Times</h3>
        <div className="peak-times">
          {analytics.peakUsageTimes.length > 0 ? (
            analytics.peakUsageTimes.map((peak, index) => (
              <div key={index} className="peak-time-item">
                <div className="peak-time">{peak.time}</div>
                <div className="peak-count">{peak.count} bookings</div>
                <div className="peak-bar">
                  <div
                    className="peak-bar-fill"
                    style={{
                      width: `${(peak.count / analytics.peakUsageTimes[0].count) * 100}%`
                    }}
                  />
                </div>
              </div>
            ))
          ) : (
            <p className="no-data">No peak usage data available</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default Analytics;
