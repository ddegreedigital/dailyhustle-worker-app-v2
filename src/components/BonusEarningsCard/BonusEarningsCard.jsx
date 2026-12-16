import React, { useState, useEffect } from 'react';

export default function BonusEarningsCard({ isDark }) {
  const [bonusData, setBonusData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBonusBalance = async () => {
      try {
        const token = localStorage.getItem("userToken");
        const baseURL = import.meta.env.VITE_API_BASE_URL || "https://daily-hustle-backend-05mi.onrender.com/api/v1";
        
        const response = await fetch(`${baseURL}/users/me/bonus-balance`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (response.ok) {
          const data = await response.json();
          setBonusData(data.data);
        }
      } catch (error) {
        console.error('Failed to fetch bonus balance:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchBonusBalance();
  }, []);

  if (loading) {
    return (
      <div className="dh-earning-card">
        <div className="dh-earning-header">
          <div className="dh-earning-icon" style={{ background: '#ff9800' }}>
            <i className="bi bi-gift" />
          </div>
          <div className="dh-earning-label">Bonus Earnings</div>
        </div>
        <div style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Loading...</div>
      </div>
    );
  }

  const currentBonus = bonusData?.amount_claimed || 0;
  const totalBonusAmount = bonusData?.amount || 0;
  const progressToBonus = totalBonusAmount > 0 ? (currentBonus / totalBonusAmount) * 100 : 0;
  const remainingToBonus = Math.max(0, totalBonusAmount - currentBonus);

  return (
    <div className="dh-earning-card">
      <div className="dh-earning-header">
        <div className="dh-earning-icon" style={{ background: '#ff9800' }}>
          <i className="bi bi-gift" />
        </div>
        <div className="dh-earning-label">Bonus Earnings</div>
      </div>
      
      <div className="dh-earning-value" style={{ marginBottom: '0.5rem' }}>
        ₦{currentBonus.toLocaleString()}
      </div>
      
      <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>
        ₦{remainingToBonus.toLocaleString()} to next bonus
      </div>
      
      {totalBonusAmount > 0 && (
        <div style={{ 
          width: '100%', 
          height: '4px', 
          background: isDark ? '#333' : '#e0e0e0', 
          borderRadius: '2px',
          overflow: 'hidden'
        }}>
          <div style={{
            width: `${progressToBonus}%`,
            height: '100%',
            background: '#ff9800',
            borderRadius: '2px',
            transition: 'width 0.3s ease'
          }} />
        </div>
      )}
    </div>
  );
}