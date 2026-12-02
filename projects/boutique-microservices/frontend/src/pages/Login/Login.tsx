import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { authErrorMessage, useAuth } from '../../contexts/AuthContext';
import { AuthField, AuthShell, SubmitButton, returnPath } from './AuthShell';

const Login: React.FC = () => {
  const { login, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = returnPath(location.state);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && isAuthenticated) return <Navigate to={from} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, 'Could not sign you in. Try again.'));
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      intro={from === '/checkout' ? 'Sign in to check out. Your bag is saved.' : 'Welcome back.'}
      error={error}
      footer={
        <>
          New here?{' '}
          <Link to="/register" state={{ from }} className="text-coral underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <AuthField id="email" label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} autoFocus />
        <AuthField id="password" label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
        <SubmitButton busy={busy} idle="Sign in" working="Signing in…" />
      </form>
    </AuthShell>
  );
};

export default Login;
