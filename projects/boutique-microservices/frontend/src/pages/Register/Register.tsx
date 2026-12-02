import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { authErrorMessage, useAuth } from '../../contexts/AuthContext';
import { AuthField, AuthShell, SubmitButton, returnPath } from '../Login/AuthShell';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One short form; the new account is signed in straight away. */
const Register: React.FC = () => {
  const { register, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = returnPath(location.state);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && isAuthenticated) return <Navigate to={from} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const [firstName, ...rest] = name.trim().split(/\s+/);
    if (!firstName) return setError('Enter your name.');
    if (!EMAIL_RE.test(email.trim())) return setError('Enter an email like name@example.com.');
    if (password.length < 8) return setError('Use at least 8 characters for your password.');

    setError('');
    setBusy(true);
    try {
      await register({ firstName, lastName: rest.join(' '), email: email.trim(), password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, 'Could not create your account. Try again.'));
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create an account"
      intro="Just your name, email and a password."
      error={error}
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={{ from }} className="text-coral underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <AuthField id="name" label="Name" autoComplete="name" value={name} onChange={setName} autoFocus />
        <AuthField id="email" label="Email" type="email" autoComplete="email" value={email} onChange={setEmail} />
        <AuthField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          hint="At least 8 characters."
        />
        <SubmitButton busy={busy} idle="Create account" working="Creating account…" />
      </form>
    </AuthShell>
  );
};

export default Register;
