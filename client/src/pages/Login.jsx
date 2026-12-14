import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser } from "../services/authService";
import PasswordInput from "../components/PasswordInput";

export default function Login() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await loginUser(formData);
      const role = data.user?.role;
      if (role === 'admin') navigate('/admin/dashboard');
      else if (role === 'worker') navigate('/worker/dashboard');
      else navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-container">
        <Link to="/" className="auth-brand">
          <img src="/urbanfix-logo.svg" alt="UrbanFix" style={{ height: "36px", width: "auto" }} />
        </Link>
        <div className="auth-heading">
          <h1>Welcome Back</h1>
          <p>Login to access your account</p>
        </div>

        {error && <p className="auth-error">{error}</p>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-email">Email Address</label>
            <input
              type="email"
              id="login-email"
              name="email"
              placeholder="Enter your email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <PasswordInput
              id="login-password"
              name="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </div>
          <div className="forgot-password">
            <a href="mailto:support@example.com?subject=Password%20reset%20request">Forgot Password?</a>
          </div>
          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? "Logging in…" : "Login"}
          </button>
        </form>

        <p className="auth-switch">Don't have an account? <Link to="/register">Register</Link></p>
        <Link to="/" className="back-home">Back to Home</Link>
      </section>
    </main>
  );
}
