import React, { useState } from 'react';
import { Cloud, LogIn, User, Lock, UserPlus, X, AlertCircle } from 'lucide-react';
import { BaoSession, loginAccount, registerAccount } from '../lib/supabase';
import { KuroLogo } from './KuroLogo';

interface Props {
  onClose: () => void;
  onSuccess: (session: BaoSession) => void;
}

export const AuthModal: React.FC<Props> = ({ onClose, onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup' && password !== confirmPw) {
      setError('Mật khẩu nhập lại chưa khớp.');
      return;
    }

    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await loginAccount(username, password)
          : await registerAccount(username, password);

      if (res.error) {
        setError(res.error);
      } else if (res.session) {
        onSuccess(res.session);
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.68)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card"
        style={{
          width: '100%',
          maxWidth: 410,
          padding: 24,
          position: 'relative',
          boxShadow: 'var(--shadow)',
        }}
      >
        <button
          className="icon-btn"
          onClick={onClose}
          style={{ position: 'absolute', top: 14, right: 14 }}
          aria-label="Đóng"
        >
          <X size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <KuroLogo size={36} />
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800 }}>
              {mode === 'login' ? 'Đăng nhập KuroHSK' : 'Tạo tài khoản KuroHSK'}
            </h2>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Cloud size={12} color="var(--jade)" /> Không cần email · Đồng bộ mọi thiết bị
            </div>
          </div>
        </div>

        <div className="level-pills" style={{ width: '100%', marginTop: 14, marginBottom: 16 }}>
          <button
            type="button"
            className={`level-pill ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            className={`level-pill ${mode === 'signup' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
          >
            Đăng ký mới
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 5 }}>
              Tên tài khoản (chữ thường, số, dấu _ . -)
            </label>
            <div style={{ position: 'relative' }}>
              <User
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type="text"
                required
                minLength={3}
                maxLength={30}
                autoComplete="username"
                placeholder="vd: khoa_hsk"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: '10px 12px 10px 36px',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 5 }}>
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <div style={{ position: 'relative' }}>
              <Lock
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: '10px 12px 10px 36px',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {mode === 'signup' && (
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 5 }}>
                Nhập lại mật khẩu
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={15}
                  style={{
                    position: 'absolute',
                    left: 12,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: '10px 12px 10px 36px',
                    fontSize: 14,
                    outline: 'none',
                  }}
                />
              </div>
            </div>
          )}

          {error && (
            <div
              style={{
                background: 'var(--coral-soft)',
                border: '1px solid var(--coral)',
                color: 'var(--coral)',
                borderRadius: 10,
                padding: '9px 12px',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-coral"
            style={{ width: '100%', marginTop: 4 }}
          >
            {mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
              ? 'Đăng nhập & Đồng bộ ngay'
              : 'Tạo tài khoản & Vào học ngay'}
          </button>
        </form>

        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 14, textAlign: 'center' }}>
          Tiến độ hiện tại trên máy sẽ tự động được gộp lên Cloud ngay sau khi đăng nhập.
        </div>
      </div>
    </div>
  );
};
