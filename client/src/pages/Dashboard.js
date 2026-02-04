import React, { useState, useEffect } from 'react';
import { getRooms, getRoomStatus, getActiveBookings } from '../services/api';
import { connectSocket, getSocket } from '../services/socket';
import UserSelector from '../components/UserSelector';
import RoomCard from '../components/RoomCard';
import './Dashboard.css';

function Dashboard({ currentUser }) {
  const [rooms, setRooms] = useState([]);
  const [activeBookings, setActiveBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
    const socket = connectSocket();

    socket.on('room-status-update', (roomsData) => {
      setRooms(roomsData);
    });

    socket.on('booking-update', () => {
      loadData();
    });

    return () => {
      socket.off('room-status-update');
      socket.off('booking-update');
    };
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [roomsRes, bookingsRes] = await Promise.all([
        getRooms(),
        getActiveBookings()
      ]);

      const roomsWithStatus = await Promise.all(
        roomsRes.data.map(async (room) => {
          const statusRes = await getRoomStatus(room.id);
          return statusRes.data;
        })
      );

      setRooms(roomsWithStatus);
      setActiveBookings(bookingsRes.data);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!currentUser) {
    return <UserSelector />;
  }

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  const activeCount = rooms.filter(r => r.status === 'occupied' || r.status === 'booked').length;
  const availableCount = rooms.filter(r => r.status === 'available').length;

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h2>Room Dashboard</h2>
        <div className="stats">
          <div className="stat-card">
            <div className="stat-value">{rooms.length}</div>
            <div className="stat-label">Total Rooms</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{activeCount}</div>
            <div className="stat-label">Active</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{availableCount}</div>
            <div className="stat-label">Available</div>
          </div>
        </div>
      </div>

      <div className="rooms-grid">
        {rooms.map(room => (
          <RoomCard
            key={room.id}
            room={room}
            currentUser={currentUser}
            activeBookings={activeBookings.filter(b => b.room_id === room.id)}
          />
        ))}
      </div>
    </div>
  );
}

export default Dashboard;
