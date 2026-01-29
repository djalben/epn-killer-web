import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

import { API_BASE_URL } from '../api/axios';
import { setCardAutoReplenishment, unsetCardAutoReplenishment } from '../api/cards';

interface UserData {
  id: number;
  email: string;
  balance: number;
  status: string;
  grade?: string;
  fee_percent?: string;
}

interface Card {
  id: number;
  nickname: string;
  last_4_digits: string;
  bin: string;
  card_status: string;
  daily_spend_limit: number;
  auto_replenish_enabled?: boolean;
  auto_replenish_threshold?: string;
  auto_replenish_amount?: string;
  card_balance?: string;
  card_type?: string;
  team_id?: number;
}

interface Transaction {
  transaction_id: number;
  amount: number;
  transaction_type: string;
  status: string;
  executed_at: string;
  merchant?: string;
  card_last_4?: string;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeMenu, setActiveMenu] = useState('dashboard');
  
  // Grade and filters
  const [userGrade, setUserGrade] = useState<{ grade: string; fee_percent: string } | null>(null);
  const [transactionFilters, setTransactionFilters] = useState({
    start_date: '',
    end_date: '',
    transaction_type: '',
    status: '',
    search: ''
  });

  // Modal states
  const [showCreateCardModal, setShowCreateCardModal] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showAutoReplenishModal, setShowAutoReplenishModal] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [newCardType, setNewCardType] = useState<'VISA' | 'MasterCard'>('VISA');
  const [newCardNickname, setNewCardNickname] = useState('');
  const [isCreatingCard, setIsCreatingCard] = useState(false);
  
  // Auto-replenish states
  const [autoReplenishThreshold, setAutoReplenishThreshold] = useState('');
  const [autoReplenishAmount, setAutoReplenishAmount] = useState('');
  const [isSettingAutoReplenish, setIsSettingAutoReplenish] = useState(false);

  // Toast notification (success/error for block/unblock)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetchDashboardData();

    // Poll for new transactions every 30 seconds
    const transactionInterval = setInterval(() => {
      fetchDashboardData();
    }, 30000);

    return () => clearInterval(transactionInterval);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const config = {
        headers: { Authorization: `Bearer ${token}` }
      };

      // Fetch user data
      const userResponse = await axios.get(`${API_BASE_URL}/user/me`, config);
      setUserData(userResponse.data);
      
      // Fetch grade info
      try {
        const gradeResponse = await axios.get(`${API_BASE_URL}/user/grade`, config);
        setUserGrade({
          grade: gradeResponse.data.grade,
          fee_percent: gradeResponse.data.fee_percent
        });
      } catch (error) {
        console.error('Error fetching grade:', error);
      }

      // Fetch cards data
      try {
        const cardsResponse = await axios.get(`${API_BASE_URL}/user/cards`, config);
        setCards(cardsResponse.data || []);
      } catch (error) {
        console.error('Error fetching cards:', error);
        setCards([]);
      }

      // Fetch transactions data with filters
      try {
        const params = new URLSearchParams();
        if (transactionFilters.start_date) params.append('start_date', transactionFilters.start_date);
        if (transactionFilters.end_date) params.append('end_date', transactionFilters.end_date);
        if (transactionFilters.transaction_type) params.append('transaction_type', transactionFilters.transaction_type);
        if (transactionFilters.status) params.append('status', transactionFilters.status);
        if (transactionFilters.search) params.append('search', transactionFilters.search);
        
        const transactionsResponse = await axios.get(
          `${API_BASE_URL}/user/report${params.toString() ? '?' + params.toString() : ''}`,
          config
        );
        setTransactions(transactionsResponse.data?.transactions || []);
      } catch (error) {
        console.error('Error fetching transactions:', error);
        setTransactions([]);
      }

      setIsLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setIsLoading(false);
      // If unauthorized, redirect to login
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/login');
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  // Create new card
  const handleCreateCard = async () => {
    console.log('[CREATE CARD] Starting card creation...');
    console.log('[CREATE CARD] Nickname:', newCardNickname);
    console.log('[CREATE CARD] Type:', newCardType);

    if (!newCardNickname.trim()) {
      setToast({ message: 'Пожалуйста, введите название карты', type: 'error' });
      return;
    }

    setIsCreatingCard(true);
    try {
      const token = localStorage.getItem('token');
      console.log('[CREATE CARD] Token exists:', !!token);

      const config = {
        headers: { Authorization: `Bearer ${token}` }
      };

      const requestData = {
        count: 1,
        nickname: newCardNickname,
        daily_limit: 500,
        merchant_name: newCardNickname || 'Default Merchant',
        card_type: newCardType // Добавляем тип карты
      };
      console.log('[CREATE CARD] Sending request:', requestData);

      // Make real API call to create card
      const response = await axios.post(`${API_BASE_URL}/user/cards/issue`, requestData, config);
      console.log('[CREATE CARD] Response received:', response.data);

      console.log('[CREATE CARD] Refreshing dashboard data...');
      // Refresh dashboard data to show new card
      await fetchDashboardData();
      console.log('[CREATE CARD] Dashboard data refreshed successfully');

      // Show success message
      setToast({ message: 'Карта успешно создана!', type: 'success' });

      // Close modal and reset form AFTER successful creation with a small delay
      // to avoid React DOM conflicts
      setTimeout(() => {
        setShowCreateCardModal(false);
        setNewCardNickname('');
        setNewCardType('VISA');
      }, 100);
    } catch (error) {
      console.error('[CREATE CARD] Error:', error);
      if (axios.isAxiosError(error)) {
        const errorMsg = error.response?.data?.message || 'Не удалось создать карту';
        console.error('[CREATE CARD] API Error:', errorMsg);
        setToast({ message: errorMsg, type: 'error' });
      } else {
        setToast({ message: 'Не удалось создать карту', type: 'error' });
      }
    } finally {
      setIsCreatingCard(false);
      console.log('[CREATE CARD] Process completed');
    }
  };

  // Block/Unblock card
  const handleToggleCardBlock = async (cardId: number, currentStatus: string) => {
    const newStatus = currentStatus === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED';
    try {
      const token = localStorage.getItem('token');
      const config = {
        headers: { Authorization: `Bearer ${token}` }
      };

      await axios.patch(
        `${API_BASE_URL}/user/cards/${cardId}/status`,
        { status: newStatus },
        config
      );

      setShowConfirmDialog(false);
      setSelectedCardId(null);

      // Instant UI update: flip status in local state so user sees BLOCKED frame immediately
      setCards((prev) =>
        prev.map((c) =>
          c.id === cardId ? { ...c, card_status: newStatus } : c
        )
      );

      setToast({
        message: newStatus === 'BLOCKED' ? 'Card blocked successfully.' : 'Card unblocked successfully.',
        type: 'success'
      });
    } catch (error) {
      console.error('Error toggling card status:', error);
      let msg = 'Failed to update card status';
      if (axios.isAxiosError(error) && error.response?.data != null) {
        const d = error.response.data;
        msg = typeof d === 'string' ? d : (d as { message?: string }).message || msg;
      }
      setToast({ message: msg, type: 'error' });
    }
  };

  // Open auto-replenish modal
  const openAutoReplenishModal = (cardId: number) => {
    setSelectedCardId(cardId);
    const card = cards.find(c => c.id === cardId);
    if (card) {
      setAutoReplenishThreshold(card.auto_replenish_threshold || '');
      setAutoReplenishAmount(card.auto_replenish_amount || '');
    }
    setShowAutoReplenishModal(true);
  };

  // Handle auto-replenish setup
  const handleSetAutoReplenish = async () => {
    if (!selectedCardId) return;
    
    const threshold = parseFloat(autoReplenishThreshold);
    const amount = parseFloat(autoReplenishAmount);

    if (isNaN(threshold) || threshold <= 0) {
      setToast({ message: 'Порог должен быть больше 0', type: 'error' });
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      setToast({ message: 'Сумма пополнения должна быть больше 0', type: 'error' });
      return;
    }

    setIsSettingAutoReplenish(true);
    try {
      await setCardAutoReplenishment(selectedCardId, {
        enabled: true,
        threshold,
        amount
      });
      setToast({ message: 'Автопополнение настроено успешно!', type: 'success' });
      setShowAutoReplenishModal(false);
      setAutoReplenishThreshold('');
      setAutoReplenishAmount('');
      await fetchDashboardData();
    } catch (error) {
      console.error('Error setting auto-replenish:', error);
      setToast({ message: 'Не удалось настроить автопополнение', type: 'error' });
    } finally {
      setIsSettingAutoReplenish(false);
    }
  };

  // Handle disable auto-replenish
  const handleDisableAutoReplenish = async (cardId: number) => {
    try {
      await unsetCardAutoReplenishment(cardId);
      setToast({ message: 'Автопополнение отключено', type: 'success' });
      await fetchDashboardData();
    } catch (error) {
      console.error('Error disabling auto-replenish:', error);
      setToast({ message: 'Не удалось отключить автопополнение', type: 'error' });
    }
  };

  // Open confirmation dialog
  const openBlockConfirmation = (cardId: number) => {
    setSelectedCardId(cardId);
    setShowConfirmDialog(true);
  };

  if (isLoading) {
    return (
      <div style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: '#000000',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: 0,
        padding: 0
      }}>
        <div style={{
          color: '#ffffff',
          fontSize: '24px',
          fontWeight: '600',
          letterSpacing: '-1px'
        }}>
          Loading...
        </div>
      </div>
    );
  }

  // Chart data for last 7 days spending
  const chartData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [
      {
        label: 'Daily Spend',
        data: [450, 680, 520, 890, 1240, 760, 950],
        borderColor: '#00e096',
        backgroundColor: (context: any) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, 300);
          gradient.addColorStop(0, 'rgba(0, 224, 150, 0.3)');
          gradient.addColorStop(1, 'rgba(0, 224, 150, 0)');
          return gradient;
        },
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: '#00e096',
        borderWidth: 2
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#ffffff',
        bodyColor: '#00e096',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 12,
        displayColors: false,
        callbacks: {
          label: (context: any) => `$${context.parsed.y}`
        }
      }
    },
    scales: {
      x: {
        grid: {
          display: false
        },
        ticks: {
          color: '#888c95',
          font: {
            size: 11
          }
        },
        border: {
          display: false
        }
      },
      y: {
        grid: {
          color: 'rgba(255, 255, 255, 0.05)',
          drawBorder: false
        },
        ticks: {
          color: '#888c95',
          font: {
            size: 11
          },
          callback: (value: any) => `$${value}`
        },
        border: {
          display: false
        }
      }
    }
  };

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      backgroundColor: '#000000',
      color: '#ffffff',
      display: 'flex',
      overflow: 'hidden',
      fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
      margin: 0,
      padding: 0,
      position: 'fixed',
      top: 0,
      left: 0
    }}>
      {/* Sidebar */}
      <aside style={{
        width: '250px',
        backgroundColor: '#000000',
        borderRight: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '20px',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{
          fontSize: '20px',
          fontWeight: '800',
          color: '#00e096',
          marginBottom: '40px',
          letterSpacing: '1px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}>
          ⚡ EPN KILLER
        </div>

        {['dashboard', 'cards', 'finance', 'team', 'api'].map((item) => (
          <div
            key={item}
            onClick={() => setActiveMenu(item)}
            style={{
              padding: '12px 15px',
              color: activeMenu === item ? '#00e096' : '#888c95',
              cursor: 'pointer',
              borderRadius: '8px',
              marginBottom: '5px',
              transition: '0.2s',
              fontSize: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              backgroundColor: activeMenu === item ? 'rgba(0, 224, 150, 0.1)' : 'transparent'
            }}
            onMouseEnter={(e) => {
              if (activeMenu !== item) {
                e.currentTarget.style.backgroundColor = 'rgba(0, 224, 150, 0.05)';
              }
            }}
            onMouseLeave={(e) => {
              if (activeMenu !== item) {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
          >
            {item === 'dashboard' && '📊 Dashboard'}
            {item === 'cards' && '💳 Cards'}
            {item === 'finance' && '💸 Finance'}
            {item === 'team' && (
              <div onClick={(e) => { e.stopPropagation(); navigate('/teams'); }} style={{ width: '100%' }}>
                👥 Команды
              </div>
            )}
            {item === 'api' && '🔌 API & Trackers'}
          </div>
        ))}

        <div
          onClick={handleLogout}
          style={{
            padding: '12px 15px',
            color: '#888c95',
            cursor: 'pointer',
            borderRadius: '8px',
            marginTop: 'auto',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 59, 59, 0.1)';
            e.currentTarget.style.color = '#ff3b3b';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.color = '#888c95';
          }}
        >
          ⚙️ Logout
        </div>
      </aside>

      {/* Main Content */}
      <div style={{
        flex: 1,
        padding: '30px',
        overflowY: 'auto'
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '30px'
        }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '700' }}>Account Overview</h1>
            <p style={{ margin: '5px 0 0', color: '#888c95', fontSize: '14px' }}>
              Welcome back, {userData?.email?.split('@')[0] || 'Arbitrage King'}
            </p>
          </div>
          <div style={{
            background: 'rgba(255, 255, 255, 0.03)',
            backdropFilter: 'blur(20px)',
            padding: '20px 30px',
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            minWidth: '200px'
          }}>
            <div style={{
              color: '#888c95',
              fontSize: '12px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              Total Balance (USDT)
            </div>
            <div style={{
              fontSize: '48px',
              fontWeight: '700',
              color: '#ffffff',
              marginTop: '5px',
              letterSpacing: '-1px'
            }}>
              $ {Number(userData?.balance || 0).toFixed(2).split('.')[0]}
              <span style={{ color: '#00e096', fontSize: '24px' }}>
                .{Number(userData?.balance || 0).toFixed(2).split('.')[1]}
              </span>
            </div>
            {userGrade && (
              <div style={{
                marginTop: '12px',
                padding: '8px 12px',
                backgroundColor: 'rgba(0, 224, 150, 0.1)',
                borderRadius: '8px',
                border: '1px solid rgba(0, 224, 150, 0.3)',
                fontSize: '12px',
                color: '#00e096',
                display: 'inline-block'
              }}>
                Grade: {userGrade.grade} • Fee: {parseFloat(userGrade.fee_percent).toFixed(1)}%
              </div>
            )}
          </div>
        </div>

        {/* Dashboard Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr',
          gap: '20px',
          marginBottom: '20px'
        }}>
          {/* Chart Container */}
          <div style={{
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            backdropFilter: 'blur(20px)',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            height: '300px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Line data={chartData} options={chartOptions} />
          </div>

          {/* Stats Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{
              background: 'rgba(255, 255, 255, 0.03)',
              backdropFilter: 'blur(20px)',
              padding: '20px',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              flex: 1
            }}>
              <div style={{
                color: '#888c95',
                fontSize: '12px',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Today's Spend
              </div>
              <div style={{
                fontSize: '24px',
                fontWeight: 'bold',
                marginTop: '10px',
                color: '#ff3b3b'
              }}>
                -$ 1,240.50
              </div>
              <div style={{ fontSize: '12px', color: '#888c95', marginTop: '5px' }}>
                32 transactions
              </div>
            </div>

            <div style={{
              background: 'rgba(255, 255, 255, 0.03)',
              backdropFilter: 'blur(20px)',
              padding: '20px',
              borderRadius: '12px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              flex: 1
            }}>
              <div style={{
                color: '#888c95',
                fontSize: '12px',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Active Cards
              </div>
              <div style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '10px' }}>
                12 <span style={{ fontSize: '14px', color: '#888c95' }}>/ 15</span>
              </div>
              <div style={{ fontSize: '12px', color: '#888c95', marginTop: '5px' }}>
                3 blocked (Antifraud)
              </div>
            </div>
          </div>
        </div>

        {/* Cards Section */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '15px'
        }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>Active Cards</h3>
          <button
          onClick={() => setShowCreateCardModal(true)}
          style={{
            backgroundColor: '#00e096',
            color: '#000',
            border: 'none',
            padding: '10px 20px',
            borderRadius: '6px',
            fontWeight: '600',
            cursor: 'pointer',
            transition: '0.2s',
            fontSize: '14px'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = '0.9';
            e.currentTarget.style.transform = 'translateY(-1px)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = '1';
            e.currentTarget.style.transform = 'translateY(0)';
          }}>
            + Issue Card
          </button>
        </div>

        {/* Cards Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '20px',
          marginBottom: '30px'
        }}>
          {cards.length === 0 ? (
            <div style={{
              gridColumn: '1 / -1',
              textAlign: 'center',
              padding: '60px 20px',
              color: '#888c95',
              fontSize: '16px'
            }}>
              No active cards. Click "+ Issue Card" to create one.
            </div>
          ) : (
            cards.map((card) => (
            <div
              key={card.id}
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.03)',
                backdropFilter: 'blur(20px)',
                border: card.card_status === 'BLOCKED' ? '1px solid #ff3b3b' : '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '20px',
                transition: '0.3s',
                opacity: card.card_status === 'BLOCKED' ? 0.7 : 1
              }}
              onMouseEnter={(e) => {
                if (card.card_status !== 'BLOCKED') {
                  e.currentTarget.style.borderColor = '#00e096';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }
              }}
              onMouseLeave={(e) => {
                if (card.card_status !== 'BLOCKED') {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }
              }}
            >
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '20px'
              }}>
                <span style={{ fontWeight: '700', fontStyle: 'italic', color: '#fff' }}>
                  {card.bin?.startsWith('4') ? 'VISA' : 'MasterCard'}
                </span>
                <span style={{
                  fontSize: '10px',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  fontWeight: '700',
                  background: card.card_status === 'ACTIVE' ? 'rgba(0, 224, 150, 0.2)' : 'rgba(255, 59, 59, 0.2)',
                  color: card.card_status === 'ACTIVE' ? '#00e096' : '#ff3b3b'
                }}>
                  {card.card_status}
                </span>
              </div>

              <div style={{
                fontFamily: 'Courier New, monospace',
                fontSize: '18px',
                letterSpacing: '2px',
                color: '#d1d5db',
                marginBottom: '10px'
              }}>
                •••• •••• •••• {card.last_4_digits}
              </div>

              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '12px',
                color: '#888c95',
                marginBottom: '5px'
              }}>
                <span>{card.nickname}</span>
                <span>${card.daily_spend_limit || 0} Daily Limit</span>
              </div>
              
              {/* Индикатор автопополнения */}
              {card.auto_replenish_enabled && (
                <div style={{
                  fontSize: '11px',
                  color: '#00e096',
                  marginBottom: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}>
                  <span>🔄</span>
                  <span>Auto-top-up: ${card.auto_replenish_threshold || 0} → ${card.auto_replenish_amount || 0}</span>
                </div>
              )}

              <div style={{ marginTop: '15px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                onClick={() => openAutoReplenishModal(card.id)}
                style={{
                  background: card.auto_replenish_enabled ? 'rgba(0, 224, 150, 0.2)' : 'transparent',
                  border: `1px solid ${card.auto_replenish_enabled ? '#00e096' : 'rgba(255, 255, 255, 0.1)'}`,
                  color: card.auto_replenish_enabled ? '#00e096' : '#888c95',
                  padding: '5px 10px',
                  borderRadius: '8px',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#00e096';
                  e.currentTarget.style.color = '#00e096';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = card.auto_replenish_enabled ? '#00e096' : 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.color = card.auto_replenish_enabled ? '#00e096' : '#888c95';
                }}>
                  {card.auto_replenish_enabled ? '⚙️ Auto-top-up' : 'Auto-top-up'}
                </button>
                {card.auto_replenish_enabled && (
                  <button
                  onClick={() => handleDisableAutoReplenish(card.id)}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(255, 59, 59, 0.3)',
                    color: '#ff3b3b',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#ff3b3b';
                    e.currentTarget.style.backgroundColor = 'rgba(255, 59, 59, 0.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'rgba(255, 59, 59, 0.3)';
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}>
                    Disable
                  </button>
                )}
                <button
                onClick={() => openBlockConfirmation(card.id)}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#888c95',
                  padding: '5px 10px',
                  borderRadius: '8px',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#ff3b3b';
                  e.currentTarget.style.color = '#ff3b3b';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.color = '#888c95';
                }}>
                  {card.card_status === 'BLOCKED' ? 'Unblock' : 'Block'}
                </button>
              </div>
            </div>
          ))
          )}
        </div>

        {/* Transactions Table */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '15px'
        }}>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>
            Recent Transactions
          </h3>
          <button
            onClick={() => {
              // Применить фильтры
              fetchDashboardData();
            }}
            style={{
              padding: '8px 16px',
              backgroundColor: 'rgba(0, 224, 150, 0.1)',
              border: '1px solid rgba(0, 224, 150, 0.3)',
              borderRadius: '8px',
              color: '#00e096',
              fontSize: '12px',
              cursor: 'pointer',
              fontWeight: '600'
            }}>
            🔍 Фильтры
          </button>
        </div>
        
        {/* Filters Panel */}
        <div style={{
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '20px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '15px',
          alignItems: 'flex-end'
        }}>
          <div style={{ flex: '1 1 200px' }}>
            <label style={{
              display: 'block',
              fontSize: '11px',
              color: '#888c95',
              marginBottom: '5px',
              textTransform: 'uppercase'
            }}>С даты</label>
            <input
              type="date"
              value={transactionFilters.start_date}
              onChange={(e) => setTransactionFilters({ ...transactionFilters, start_date: e.target.value })}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                outline: 'none'
              }}
            />
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label style={{
              display: 'block',
              fontSize: '11px',
              color: '#888c95',
              marginBottom: '5px',
              textTransform: 'uppercase'
            }}>По дату</label>
            <input
              type="date"
              value={transactionFilters.end_date}
              onChange={(e) => setTransactionFilters({ ...transactionFilters, end_date: e.target.value })}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                outline: 'none'
              }}
            />
          </div>
          <div style={{ flex: '1 1 150px' }}>
            <label style={{
              display: 'block',
              fontSize: '11px',
              color: '#888c95',
              marginBottom: '5px',
              textTransform: 'uppercase'
            }}>Тип</label>
            <select
              value={transactionFilters.transaction_type}
              onChange={(e) => setTransactionFilters({ ...transactionFilters, transaction_type: e.target.value })}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                outline: 'none',
                cursor: 'pointer'
              }}>
              <option value="">Все</option>
              <option value="FUND">Пополнение</option>
              <option value="CAPTURE">Списание</option>
              <option value="DECLINE">Отказ</option>
            </select>
          </div>
          <div style={{ flex: '1 1 150px' }}>
            <label style={{
              display: 'block',
              fontSize: '11px',
              color: '#888c95',
              marginBottom: '5px',
              textTransform: 'uppercase'
            }}>Статус</label>
            <select
              value={transactionFilters.status}
              onChange={(e) => setTransactionFilters({ ...transactionFilters, status: e.target.value })}
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                outline: 'none',
                cursor: 'pointer'
              }}>
              <option value="">Все</option>
              <option value="APPROVED">Успешно</option>
              <option value="DECLINED">Отклонено</option>
            </select>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <label style={{
              display: 'block',
              fontSize: '11px',
              color: '#888c95',
              marginBottom: '5px',
              textTransform: 'uppercase'
            }}>Поиск</label>
            <input
              type="text"
              value={transactionFilters.search}
              onChange={(e) => setTransactionFilters({ ...transactionFilters, search: e.target.value })}
              placeholder="Поиск по описанию..."
              style={{
                width: '100%',
                padding: '8px 12px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                outline: 'none'
              }}
            />
          </div>
          <button
            onClick={() => {
              setTransactionFilters({ start_date: '', end_date: '', transaction_type: '', status: '', search: '' });
              fetchDashboardData();
            }}
            style={{
              padding: '8px 16px',
              backgroundColor: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              color: '#888c95',
              fontSize: '12px',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}>
            Сбросить
          </button>
        </div>
        <div style={{
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          backdropFilter: 'blur(20px)',
          borderRadius: '12px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          padding: '20px'
        }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse'
          }}>
            <thead>
              <tr>
                <th style={{
                  textAlign: 'left',
                  color: '#888c95',
                  fontSize: '12px',
                  paddingBottom: '15px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                  fontWeight: '600'
                }}>Time</th>
                <th style={{
                  textAlign: 'left',
                  color: '#888c95',
                  fontSize: '12px',
                  paddingBottom: '15px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                  fontWeight: '600'
                }}>Merchant</th>
                <th style={{
                  textAlign: 'left',
                  color: '#888c95',
                  fontSize: '12px',
                  paddingBottom: '15px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                  fontWeight: '600'
                }}>Card</th>
                <th style={{
                  textAlign: 'left',
                  color: '#888c95',
                  fontSize: '12px',
                  paddingBottom: '15px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                  fontWeight: '600'
                }}>Amount</th>
                <th style={{
                  textAlign: 'left',
                  color: '#888c95',
                  fontSize: '12px',
                  paddingBottom: '15px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                  fontWeight: '600'
                }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{
                    padding: '40px 0',
                    textAlign: 'center',
                    color: '#888c95',
                    fontSize: '14px'
                  }}>
                    No transactions yet
                  </td>
                </tr>
              ) : (
                transactions.slice(0, 10).map((tx, index) => {
                  const txDate = new Date(tx.executed_at);
                  const timeStr = txDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
                  const statusColor = tx.status === 'SUCCESS' ? '#00e096' : '#ff3b3b';

                  return (
                <tr key={tx.transaction_id || index}>
                  <td style={{
                    padding: '15px 0',
                    fontSize: '14px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)'
                  }}>{timeStr}</td>
                  <td style={{
                    padding: '15px 0',
                    fontSize: '14px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)'
                  }}>
                    <span style={{
                      width: '24px',
                      height: '24px',
                      background: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: '50%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '10px',
                      marginRight: '10px'
                    }}>
                      {(tx.merchant || tx.transaction_type || 'T').charAt(0).toUpperCase()}
                    </span>
                    {tx.merchant || tx.transaction_type || 'Transaction'}
                  </td>
                  <td style={{
                    padding: '15px 0',
                    fontSize: '14px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)'
                  }}>..{tx.card_last_4 || '****'}</td>
                  <td style={{
                    padding: '15px 0',
                    fontSize: '14px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)',
                    color: '#ffffff'
                  }}>-$ {Number(tx.amount || 0).toFixed(2)}</td>
                  <td style={{
                    padding: '15px 0',
                    fontSize: '14px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)',
                    color: statusColor
                  }}>{tx.status}</td>
                </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Toast notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '12px 24px',
            borderRadius: '12px',
            backgroundColor: toast.type === 'success' ? 'rgba(0, 224, 150, 0.15)' : 'rgba(255, 59, 59, 0.15)',
            border: `1px solid ${toast.type === 'success' ? '#00e096' : '#ff3b3b'}`,
            color: toast.type === 'success' ? '#00e096' : '#ff3b3b',
            fontSize: '14px',
            fontWeight: '600',
            zIndex: 10001,
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
            backdropFilter: 'blur(12px)'
          }}
        >
          {toast.message}
        </div>
      )}

      {/* Confirmation Dialog (Block / Unblock) */}
      {showConfirmDialog && (() => {
        const card = selectedCardId ? cards.find((c) => c.id === selectedCardId) : null;
        const isUnblock = card?.card_status === 'BLOCKED';
        return (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000
        }}
        onClick={() => setShowConfirmDialog(false)}>
          <div style={{
            backgroundColor: 'rgba(18, 18, 18, 0.95)',
            backdropFilter: 'blur(40px)',
            borderRadius: '24px',
            padding: '40px',
            width: '90%',
            maxWidth: '400px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
            textAlign: 'center'
          }}
          onClick={(e) => e.stopPropagation()}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              backgroundColor: isUnblock ? 'rgba(0, 224, 150, 0.2)' : 'rgba(255, 59, 59, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 24px',
              fontSize: '32px'
            }}>
              {isUnblock ? '🔓' : '⚠️'}
            </div>

            <h2 style={{
              margin: '0 0 12px 0',
              fontSize: '24px',
              fontWeight: '700',
              color: '#ffffff',
              letterSpacing: '-1px'
            }}>
              {isUnblock ? 'Unblock This Card?' : 'Block This Card?'}
            </h2>

            <p style={{
              margin: '0 0 32px 0',
              fontSize: '14px',
              color: '#888c95',
              lineHeight: '1.6'
            }}>
              {isUnblock
                ? 'This card will be active again and can be used for transactions.'
                : 'This card will be immediately blocked and cannot be used for transactions until you unblock it.'}
            </p>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setShowConfirmDialog(false)}
                style={{
                  flex: 1,
                  padding: '16px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: '#888c95',
                  fontWeight: '600',
                  fontSize: '16px',
                  cursor: 'pointer',
                  transition: '0.2s'
                }}>
                Cancel
              </button>
              <button
                onClick={() => {
                  if (selectedCardId && card) {
                    handleToggleCardBlock(selectedCardId, card.card_status);
                  }
                }}
                style={{
                  flex: 1,
                  padding: '16px',
                  backgroundColor: isUnblock ? '#00e096' : '#ff3b3b',
                  border: 'none',
                  borderRadius: '12px',
                  color: isUnblock ? '#000' : '#ffffff',
                  fontWeight: '700',
                  fontSize: '16px',
                  cursor: 'pointer',
                  transition: '0.2s'
                }}>
                {isUnblock ? 'Unblock Card' : 'Block Card'}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Auto-Replenish Modal */}
      {showAutoReplenishModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000
        }}
        onClick={() => setShowAutoReplenishModal(false)}>
          <div style={{
            backgroundColor: 'rgba(18, 18, 18, 0.95)',
            backdropFilter: 'blur(40px)',
            borderRadius: '24px',
            padding: '40px',
            width: '90%',
            maxWidth: '500px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
          }}
          onClick={(e) => e.stopPropagation()}>
            <h2 style={{
              margin: '0 0 24px 0',
              fontSize: '24px',
              fontWeight: '700',
              color: '#ffffff',
              letterSpacing: '-1px'
            }}>
              Настройка автопополнения
            </h2>

            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: '600',
                color: '#888c95',
                marginBottom: '8px',
                textTransform: 'uppercase',
                letterSpacing: '1px'
              }}>
                Порог (минимальный баланс карты)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={autoReplenishThreshold}
                onChange={(e) => setAutoReplenishThreshold(e.target.value)}
                placeholder="50.00"
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: '#ffffff',
                  fontSize: '16px',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ marginBottom: '32px' }}>
              <label style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: '600',
                color: '#888c95',
                marginBottom: '8px',
                textTransform: 'uppercase',
                letterSpacing: '1px'
              }}>
                Сумма пополнения
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={autoReplenishAmount}
                onChange={(e) => setAutoReplenishAmount(e.target.value)}
                placeholder="100.00"
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: '#ffffff',
                  fontSize: '16px',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => {
                  setShowAutoReplenishModal(false);
                  setAutoReplenishThreshold('');
                  setAutoReplenishAmount('');
                }}
                style={{
                  flex: 1,
                  padding: '16px',
                  backgroundColor: 'transparent',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: '#888c95',
                  fontWeight: '600',
                  fontSize: '16px',
                  cursor: 'pointer',
                  transition: '0.2s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#fff';
                  e.currentTarget.style.color = '#fff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.color = '#888c95';
                }}>
                Отмена
              </button>
              <button
                onClick={handleSetAutoReplenish}
                disabled={isSettingAutoReplenish}
                style={{
                  flex: 1,
                  padding: '16px',
                  backgroundColor: '#00e096',
                  border: 'none',
                  borderRadius: '12px',
                  color: '#000',
                  fontWeight: '700',
                  fontSize: '16px',
                  cursor: isSettingAutoReplenish ? 'not-allowed' : 'pointer',
                  opacity: isSettingAutoReplenish ? 0.5 : 1,
                  transition: '0.2s'
                }}>
                {isSettingAutoReplenish ? 'Настройка...' : 'Включить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Card Modal */}
      {showCreateCardModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000
        }}
        onClick={() => setShowCreateCardModal(false)}>
          <div style={{
            backgroundColor: 'rgba(18, 18, 18, 0.95)',
            backdropFilter: 'blur(40px)',
            borderRadius: '24px',
            padding: '40px',
            width: '90%',
            maxWidth: '500px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
          }}
          onClick={(e) => e.stopPropagation()}>
            <h2 style={{
              margin: '0 0 24px 0',
              fontSize: '28px',
              fontWeight: '700',
              color: '#ffffff',
              letterSpacing: '-1px'
            }}>
              Issue New Card
            </h2>

            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: '600',
                color: '#888c95',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '12px'
              }}>
                Card Type
              </label>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => setNewCardType('VISA')}
                  style={{
                    flex: 1,
                    padding: '16px',
                    backgroundColor: newCardType === 'VISA' ? 'rgba(0, 224, 150, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                    border: newCardType === 'VISA' ? '2px solid #00e096' : '2px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    color: newCardType === 'VISA' ? '#00e096' : '#888c95',
                    fontWeight: '700',
                    fontSize: '16px',
                    cursor: 'pointer',
                    transition: '0.2s'
                  }}>
                  VISA
                </button>
                <button
                  onClick={() => setNewCardType('MasterCard')}
                  style={{
                    flex: 1,
                    padding: '16px',
                    backgroundColor: newCardType === 'MasterCard' ? 'rgba(0, 224, 150, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                    border: newCardType === 'MasterCard' ? '2px solid #00e096' : '2px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '12px',
                    color: newCardType === 'MasterCard' ? '#00e096' : '#888c95',
                    fontWeight: '700',
                    fontSize: '16px',
                    cursor: 'pointer',
                    transition: '0.2s'
                  }}>
                  MasterCard
                </button>
              </div>
            </div>

            <div style={{ marginBottom: '32px' }}>
              <label style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: '600',
                color: '#888c95',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '12px'
              }}>
                Card Nickname
              </label>
              <input
                type="text"
                placeholder="e.g., FB Ads Campaign"
                value={newCardNickname}
                onChange={(e) => setNewCardNickname(e.target.value)}
                style={{
                  width: '100%',
                  padding: '16px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: '#ffffff',
                  fontSize: '16px',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setShowCreateCardModal(false)}
                style={{
                  flex: 1,
                  padding: '16px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '12px',
                  color: '#888c95',
                  fontWeight: '600',
                  fontSize: '16px',
                  cursor: 'pointer',
                  transition: '0.2s'
                }}>
                Cancel
              </button>
              <button
                onClick={handleCreateCard}
                disabled={isCreatingCard}
                style={{
                  flex: 1,
                  padding: '16px',
                  backgroundColor: '#00e096',
                  border: 'none',
                  borderRadius: '12px',
                  color: '#000000',
                  fontWeight: '700',
                  fontSize: '16px',
                  cursor: isCreatingCard ? 'not-allowed' : 'pointer',
                  opacity: isCreatingCard ? 0.5 : 1,
                  transition: '0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}>
                {isCreatingCard && (
                  <div style={{
                    width: '16px',
                    height: '16px',
                    border: '2px solid #000000',
                    borderTopColor: 'transparent',
                    borderRadius: '50%',
                    animation: 'spin 0.6s linear infinite'
                  }} />
                )}
                {isCreatingCard ? 'Creating...' : 'Create Card'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
