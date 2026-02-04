import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import NotificationCenter from './NotificationCenter';
import './Navbar.css';

function Navbar({ currentUser, setCurrentUser }) {
  const location = useLocation();

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('currentUser');
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-brand">
          <h1>Meeting Room Booking</h1>
        </Link>
        <div className="navbar-links">
          <Link 
            to="/" 
            className={location.pathname === '/' ? 'active' : ''}
          >
            Dashboard
          </Link>
          <Link 
            to="/book" 
            className={location.pathname === '/book' ? 'active' : ''}
          >
            Book Room
          </Link>
          <Link 
            to="/timeline" 
            className={location.pathname === '/timeline' ? 'active' : ''}
          >
            Timeline
          </Link>
          <Link 
            to="/analytics" 
            className={location.pathname === '/analytics' ? 'active' : ''}
          >
            Analytics
          </Link>
          {currentUser ? (
            <div className="user-section">
              <NotificationCenter userId={currentUser.id} />
              <span className="user-name">{currentUser.name}</span>
              <button onClick={handleLogout} className="logout-btn">Logout</button>
            </div>
          ) : (
            <button className="login-prompt">Please select a user</button>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
