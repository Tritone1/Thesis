'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';

// Password strength validator
const validatePasswordStrength = (password) => {
  const requirements = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    numberOrSymbol: /[0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
  };
  
  return {
    ...requirements,
    isValid: Object.values(requirements).every(v => v === true)
  };
};

function ResetPasswordContent() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    numberOrSymbol: false,
    isValid: false
  });
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');

  useEffect(() => {
    if (!token) {
      setError('Invalid or missing reset token. Please use the link from your email.');
    }
  }, [token]);

  useEffect(() => {
    if (newPassword) {
      setPasswordStrength(validatePasswordStrength(newPassword));
    }
  }, [newPassword]);

  const validatePasswords = () => {
    if (!newPassword || !confirmPassword) {
      toast.error('Please fill in all fields');
      return false;
    }

    if (!passwordStrength.isValid) {
      toast.error('Password does not meet all requirements');
      return false;
    }

    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validatePasswords()) return;

    try {
      setLoading(true);
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          token,
          newPassword,
          confirmPassword
        })
      });

      const data = await res.json();

      if (res.ok) {
        setSubmitted(true);
        toast.success('Password reset successfully! Redirecting to login...');
        setTimeout(() => {
          router.push('/login');
        }, 2000);
      } else {
        setError(data.message || 'Failed to reset password');
        toast.error(data.message || 'Failed to reset password');
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="bg-gray-800 rounded-lg shadow-2xl p-8 border border-gray-700">
          {/* Logo/Icon */}
          <div className="text-center mb-8">
            <div className="text-5xl mb-2">🔑</div>
            <h1 className="text-2xl font-bold text-white">Reset Password</h1>
            <p className="text-gray-400 text-sm mt-2">Create a strong new password</p>
          </div>

          {error && (
            <div className="bg-red-900 bg-opacity-30 border border-red-700 rounded-lg p-4 mb-6">
              <p className="text-red-300 text-sm">❌ {error}</p>
            </div>
          )}

          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* New Password */}
              <div>
                <label htmlFor="newPassword" className="block text-sm font-medium text-gray-300 mb-2">
                  🔐 New Password
                </label>
                <div className="relative">
                  <input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter strong password"
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-white placeholder-gray-500 transition pr-10"
                    disabled={loading || !!error}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-gray-400 hover:text-gray-300"
                  >
                    {showPassword ? '👁️' : '👁️‍🗨️'}
                  </button>
                </div>
              </div>

              {/* Password Requirements */}
              <div className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded-lg p-4">
                <p className="text-sm text-blue-300 font-semibold mb-3">📋 Password Requirements:</p>
                <ul className="text-sm space-y-2">
                  <li className={passwordStrength.length ? 'text-green-400' : 'text-gray-400'}>
                    {passwordStrength.length ? '✅' : '⭕'} At least 8 characters
                  </li>
                  <li className={passwordStrength.uppercase ? 'text-green-400' : 'text-gray-400'}>
                    {passwordStrength.uppercase ? '✅' : '⭕'} At least one UPPERCASE letter
                  </li>
                  <li className={passwordStrength.lowercase ? 'text-green-400' : 'text-gray-400'}>
                    {passwordStrength.lowercase ? '✅' : '⭕'} At least one lowercase letter
                  </li>
                  <li className={passwordStrength.numberOrSymbol ? 'text-green-400' : 'text-gray-400'}>
                    {passwordStrength.numberOrSymbol ? '✅' : '⭕'} At least one number (0-9) OR symbol (!@#$%^&* etc)
                  </li>
                </ul>
              </div>

              {/* Confirm Password */}
              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-300 mb-2">
                  ✅ Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-white placeholder-gray-500 transition pr-10"
                    disabled={loading || !!error}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-3 text-gray-400 hover:text-gray-300"
                  >
                    {showConfirm ? '👁️' : '👁️‍🗨️'}
                  </button>
                </div>
                {confirmPassword && newPassword === confirmPassword && passwordStrength.isValid && (
                  <p className="text-xs text-green-400 mt-1">✅ Passwords match & all requirements met</p>
                )}
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || !!error || !token || !passwordStrength.isValid}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-semibold py-3 rounded-lg transition duration-200"
              >
                {loading ? '⏳ Resetting...' : '🔄 Reset Password'}
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Success Message */}
              <div className="bg-green-900 bg-opacity-30 border border-green-700 rounded-lg p-6 text-center">
                <div className="text-4xl mb-3">✅</div>
                <h2 className="text-xl font-bold text-green-400 mb-2">Password Reset!</h2>
                <p className="text-green-300 text-sm">
                  Your password has been successfully updated. You'll be redirected to login.
                </p>
              </div>

              {/* Next Steps */}
              <div className="bg-gray-700 rounded-lg p-4 space-y-3">
                <p className="text-gray-300 text-sm font-semibold">🎉 What's next?</p>
                <p className="text-gray-400 text-sm">
                  You'll be redirected to the login page where you can sign in with your new password.
                </p>
              </div>

              {/* Manual Redirect */}
              <Link
                href="/login"
                className="block w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition text-center"
              >
                🚀 Go to Login
              </Link>
            </div>
          )}

          {/* Footer Links */}
          {!submitted && (
            <div className="mt-8 text-center">
              <p className="text-gray-400 text-sm">
                Remembered your password?{' '}
                <Link href="/login" className="text-blue-400 hover:text-blue-300 font-semibold transition">
                  Login
                </Link>
              </p>
            </div>
          )}
        </div>

        {/* Bottom Info */}
        <div className="text-center mt-6 text-gray-500 text-xs">
          <p>🛡️ Your password reset link expires in 30 minutes</p>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-900 flex items-center justify-center"><div className="text-gray-400">Loading...</div></div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
