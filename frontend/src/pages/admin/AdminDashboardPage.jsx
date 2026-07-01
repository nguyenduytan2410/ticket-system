import { useEffect, useState } from 'react';
import { fetchAdminStats, fetchHeldTickets } from '../../services/admin.service';
import { useSocket } from '../../context/SocketContext';
import { useAuth } from '../../context/AuthContext';
import CountdownTimer from '../../components/CountdownTimer';

export default function AdminDashboardPage() {
  const { socket } = useSocket();
  const { logout } = useAuth();
  const [stats, setStats] = useState(null);
  const [heldTickets, setHeldTickets] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    Promise.all([fetchAdminStats(), fetchHeldTickets()])
      .then(([statsData, heldData]) => {
        setStats(statsData);
        setHeldTickets(heldData.heldTickets);
        setStatus('success');
      })
      .catch(() => setStatus('error'));
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    function handleHeldList(payload) {
      setHeldTickets(payload.heldTickets);
    }
    function handleSold() {
      fetchAdminStats().then(setStats).catch(() => {});
    }
    socket.on('admin:heldList', handleHeldList);
    socket.on('ticket:sold', handleSold);
    return () => {
      socket.off('admin:heldList', handleHeldList);
      socket.off('ticket:sold', handleSold);
    };
  }, [socket]);

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Admin Dashboard</h2>
        <button className="btn btn-secondary" onClick={logout}>
          Đăng xuất
        </button>
      </div>

      {status === 'loading' && <p>Đang tải...</p>}
      {status === 'error' && <div className="banner banner-error">Không tải được dữ liệu</div>}

      {stats && (
        <div className="stat-grid">
          <div className="stat-card">
            <div className="label">Vé đã bán</div>
            <div className="value">{stats.soldCount}</div>
          </div>
          <div className="stat-card">
            <div className="label">Doanh thu</div>
            <div className="value">{stats.totalRevenue.toLocaleString('vi-VN')}đ</div>
          </div>
          <div className="stat-card">
            <div className="label">Vé đang giữ</div>
            <div className="value">{heldTickets.length}</div>
          </div>
        </div>
      )}

      <h3>Vé đang bị khóa tạm thời</h3>
      <table>
        <thead>
          <tr>
            <th>Mã vé</th>
            <th>Loại</th>
            <th>Giá</th>
            <th>Hết hạn giữ sau</th>
          </tr>
        </thead>
        <tbody>
          {heldTickets.map((t) => (
            <tr key={t.ticketId}>
              <td>{t.code}</td>
              <td>{t.ticketTypeName}</td>
              <td>{t.price?.toLocaleString('vi-VN')}đ</td>
              <td>
                <CountdownTimer expiresAt={t.holdExpiresAt} compact />
              </td>
            </tr>
          ))}
          {heldTickets.length === 0 && (
            <tr>
              <td colSpan={4}>Không có vé nào đang bị giữ</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
