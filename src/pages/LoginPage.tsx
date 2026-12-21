// LoginPage.tsx (Updated)

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./LoginPage.css";
import { useAdminTheme } from '../admin-theme/AdminThemeContext';
import api from '../services/api';
import { storage } from '../utils/storage';
import logo from '../assets/logo1.png';

export default function LoginPage() {

  const [appName, setAppName] = useState("ChandraTara Ind");
  const [logoUrl, setLogoUrl] = useState("");

  useEffect(() => {
    let isMounted = true;

    const fetchConfiguration = async () => {
      try {
        const response = await api.get("/config/getConfiguration");
        const responseData = response?.data;
        const config =
          responseData?.data ??
          responseData?.configuration ??
          responseData;

        if (!isMounted || !config) return;

        const configuredAppName = config.appName ?? config.appname;
        const configuredLogoUrl = config.logoUrl ?? config.logo_url;

        if (typeof configuredAppName === "string" && configuredAppName.trim()) {
          setAppName(configuredAppName);
        }

        if (typeof configuredLogoUrl === "string" && configuredLogoUrl.trim()) {
          setLogoUrl(configuredLogoUrl);
        }
      } catch (error) {
        console.error("Failed to fetch application configuration:", error);
      }
    };

    void fetchConfiguration();

    return () => {
      isMounted = false;
    };
  }, []);


  const navigate = useNavigate();
  const { theme } = useAdminTheme();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    if (!email.includes('@')) {
      setError("Please enter a valid email address");
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post('/user/login', {
        username: email,
        password: password
      });

      if (response.data && response.data.success === 1) {
        const { data } = response.data;
        
            // Map the API response to match the UserData interface
        const mappedUser = {
          userId: data.user.userId || data.user.id?.toString() || data.user.email,
          fullName: data.user.full_name || data.user.fullName || data.user.name || 'User',
          mobileNumber: data.user.mobile_no || data.user.mobileNumber || null,
          email: data.user.email,
          role: data.user.role ? {
            id: data.user.role.id,
            name: data.user.role.name
          } : undefined
        };

        // Store all auth data including modules
        storage.setAuthData({
          user: mappedUser,
          token: data.token,
          modules: data.user.modules // Store modules from response
        });

        console.log('Login successful:', response.data);
        console.log('Mapped user data:', mappedUser);
        console.log('User modules:', data.user.modules);
        
        navigate("/home");
      } else {
        setError(response.data?.message || "Invalid email or password. Please try again.");
      }
    } catch (err: any) {
      console.error('Login error:', err);
      
      if (err.response) {
        if (err.response.status === 401) {
          setError("Invalid email or password. Please try again.");
        } else if (err.response.status === 404) {
          setError("User not found. Please check your email.");
        } else if (err.response.status === 500) {
          setError("Server error. Please try again later.");
        } else {
          setError(err.response.data?.message || "Login failed. Please try again.");
        }
      } else if (err.request) {
        setError("Network error. Please check your connection.");
      } else {
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleLogin(e);
    }
  };

  return (
    <div className={`login-page ${theme}`}>
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <div className="login-logo">
              {/*<img src={logo} alt="SculptERP Logo" className="login-logo-image" />*/}
               <img
      src={logoUrl || logo}
      alt={`${appName} Logo`}
      className="login-logo-image"
      onError={(e) => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = logo;
      }}
    />
            </div>
            {/*<h1>ChandraTara ERP</h1>*/}
            <h1>{appName}</h1>
            <p>Sign in to your account to continue</p>
          </div>

          {error && (
            <div className="error-message">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {error}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <div className="input-wrapper">
                <svg className="input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary, #6c7a91)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
                <input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyPress={handleKeyPress}
                  required
                  autoFocus
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="input-wrapper">
                <svg className="input-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary, #6c7a91)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyPress={handleKeyPress}
                  required
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  disabled={isLoading}
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary, #6c7a91)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary, #6c7a91)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="form-options">
              <label className="remember-me">
                <input type="checkbox" disabled={isLoading} />
                <span>Remember me</span>
              </label>
              <a href="#" className="forgot-link">Forgot Password?</a>
            </div>

            <button 
              type="submit" 
              className={`login-button ${isLoading ? 'loading' : ''}`}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="spinner"></span>
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <div className="login-footer">
            <p>© 2026 SculptERP. All rights reserved.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

