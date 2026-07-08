'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email) {
      toast.error('Please enter your email');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email })
      });

      const data = await res.json();

      if (res.ok) {
        setSubmitted(true);
        toast.success('Check your email for password reset instructions!');
      } else {
        toast.error(data.message || 'Failed to process request');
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
            <div className="text-5xl mb-2">🔐</div>
            <h1 className="text-2xl font-bold text-white">Forgot Password?</h1>
            <p className="text-gray-400 text-sm mt-2">No worries! We'll help you reset it.</p>
          </div>

          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Email Input */}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
                  📧 Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-white placeholder-gray-500 transition"
                  disabled={loading}
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-semibold py-3 rounded-lg transition duration-200"
              >
                {loading ? '⏳ Sending...' : '📨 Send Reset Link'}
              </button>

              {/* Info Box */}
              <div className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded-lg p-4">
                <p className="text-sm text-blue-300">
                  <span className="font-semibold">💡 Tip:</span> We'll send you a password reset link valid for 30 minutes.
                </p>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Success Message */}
              <div className="bg-green-900 bg-opacity-30 border border-green-700 rounded-lg p-6 text-center">
                <div className="text-4xl mb-3">✅</div>
                <h2 className="text-xl font-bold text-green-400 mb-2">Check Your Email!</h2>
                <p className="text-green-300 text-sm">
                  We've sent a password reset link to <span className="font-semibold">{email}</span>
                </p>
              </div>

              {/* Instructions */}
              <div className="bg-gray-700 rounded-lg p-4 space-y-3">
                <p className="text-gray-300 text-sm font-semibold">📋 What's next?</p>
                <ol className="text-gray-400 text-sm space-y-2">
                  <li>1. Check your email inbox</li>
                  <li>2. Click the reset password link</li>
                  <li>3. Create a new password</li>
                  <li>4. Login with your new password</li>
                </ol>
              </div>

              {/* Warning */}
              <div className="bg-yellow-900 bg-opacity-20 border border-yellow-700 rounded-lg p-4">
                <p className="text-yellow-300 text-sm">
                  ⚠️ <span className="font-semibold">Link expires in 30 minutes</span> for security.
                </p>
              </div>

              {/* Back to Login */}
              <button
                onClick={() => setSubmitted(false)}
                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 rounded-lg transition duration-200"
              >
                🔄 Try Another Email
              </button>
            </div>
          )}

          {/* Footer Links */}
          <div className="mt-8 text-center space-y-2">
            <p className="text-gray-400 text-sm">
              Remember your password?{' '}
              <Link href="/login" className="text-blue-400 hover:text-blue-300 font-semibold transition">
                Login
              </Link>
            </p>
            <p className="text-gray-400 text-sm">
              Don't have an account?{' '}
              <Link href="/register" className="text-blue-400 hover:text-blue-300 font-semibold transition">
                Sign up
              </Link>
            </p>
          </div>
        </div>

        {/* Bottom Info */}
        <div className="text-center mt-6 text-gray-500 text-xs">
          <p>🛡️ Your email and security are important to us</p>
        </div>
      </div>
    </div>
  );
}
