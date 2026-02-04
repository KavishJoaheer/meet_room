import React, { useState, useEffect } from 'react';
import { getUsers, createUser } from '../services/api';
import './UserSelector.css';

function UserSelector({ onSelectUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({ email: '', name: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const response = await getUsers();
      setUsers(response.data);
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.email || !formData.name) {
      setError('Please fill in all fields');
      return;
    }

    try {
      const response = await createUser(formData.email, formData.name);
      setUsers([...users, response.data]);
      setFormData({ email: '', name: '' });
      setShowCreateForm(false);
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to create user');
    }
  };

  const handleSelectUser = (user) => {
    if (onSelectUser) {
      onSelectUser(user);
    } else {
      // Update parent via localStorage and reload
      localStorage.setItem('currentUser', JSON.stringify(user));
      window.location.reload();
    }
  };

  if (loading) {
    return <div className="user-selector-loading">Loading users...</div>;
  }

  return (
    <div className="user-selector">
      <div className="user-selector-card">
        <h2>Select or Create User</h2>
        <p className="user-selector-subtitle">Choose a user to continue</p>

        {error && <div className="error-message">{error}</div>}

        {!showCreateForm ? (
          <>
            <div className="users-list">
              {users.map(user => (
                <button
                  key={user.id}
                  className="user-item"
                  onClick={() => handleSelectUser(user)}
                >
                  <div className="user-item-name">{user.name}</div>
                  <div className="user-item-email">{user.email}</div>
                </button>
              ))}
            </div>
            <button
              className="create-user-btn"
              onClick={() => setShowCreateForm(true)}
            >
              + Create New User
            </button>
          </>
        ) : (
          <form onSubmit={handleCreateUser} className="create-user-form">
            <input
              type="text"
              placeholder="Full Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <input
              type="email"
              placeholder="Email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
            <div className="form-actions">
              <button type="submit" className="submit-btn">Create User</button>
              <button
                type="button"
                className="cancel-btn"
                onClick={() => {
                  setShowCreateForm(false);
                  setError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default UserSelector;
