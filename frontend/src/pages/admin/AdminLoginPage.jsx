import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadingButton from '../../components/LoadingButton';
import { adminLogin } from '../../services/admin.service';
import { useAuth } from '../../context/AuthContext';

export default function AdminLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit() {
    setError(null);
    try {
      const data = await adminLogin(username, password);
      login(data.token, data.admin);
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 360 }}>
      <h2>Admin Login</h2>
      {error && <div className="banner banner-error">{error}</div>}
      <div className="form-group">
        <label>Username</label>
        <input value={username} onChange={(e) => setUsername(e.target.value)} />
      </div>
      <div className="form-group">
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <LoadingButton onClick={handleSubmit} disabled={!username || !password}>
        Đăng nhập
      </LoadingButton>
    </div>
  );
}
