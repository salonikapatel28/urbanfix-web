import { Link } from "react-router-dom";
import { TopographyBackground } from "@/components/ui/backgrounds-topography";

export default function Home() {
  return (
    <div className="website">
      <header className="navbar">
        <Link
          className="brand"
          to="/"
          aria-label="Public Issue Reporting System home"
        >
          <img src="/urbanfix-logo.svg" alt="UrbanFix" style={{ height: "40px", width: "auto" }} />
        </Link>

        <nav className="nav-links">
          <Link className="active" to="/">
            Home
          </Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </nav>

        <div className="nav-actions">
          <Link className="login-btn" to="/login">
            Login
          </Link>
          <Link className="register-btn" to="/register">
            Register
          </Link>
        </div>
      </header>

      <main id="home">
        <TopographyBackground
          className="w-full bg-[radial-gradient(ellipse_at_center,#ffffff_0%,#eef5ff_100%)] text-[#0866e8]/30"
          lineColor="rgba(8, 102, 232, 0.24)"
          levels={16}
          speed={1}
          scale={1}
          peak={1}
          interactive
        >
          <section className="hero relative z-10">
            <div className="hero-content">
              <h1>
                Report Public Issues
                <span>Make Our City Better</span>
              </h1>
              <p>
                Help improve your community by reporting public issues. Submit
                concerns, follow their progress, and help make your neighbourhood
                cleaner, safer, and better for everyone.
              </p>
              <div className="hero-actions">
                <Link className="primary-btn" to="/login">
                  Report an Issue
                </Link>
                <Link className="secondary-btn" to="/login">
                  Track Your Report
                </Link>
              </div>
            </div>

            <div className="hero-image">
              <img
                src="https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1200&q=85"
                alt="City skyline and urban buildings"
              />
            </div>
          </section>
        </TopographyBackground>

        <section className="benefits" id="about" aria-label="How it works">
          <article className="benefit">
            <div className="benefit-icon">01</div>
            <div>
              <h3>Report Easily</h3>
              <p>
                Submit public issues with useful details and location
                information.
              </p>
            </div>
          </article>
          <article className="benefit">
            <div className="benefit-icon">02</div>
            <div>
              <h3>Track Progress</h3>
              <p>
                Follow updates as your reported issue moves toward resolution.
              </p>
            </div>
          </article>
          <article className="benefit">
            <div className="benefit-icon">03</div>
            <div>
              <h3>Build a Better City</h3>
              <p>
                Work together with local departments to improve public spaces.
              </p>
            </div>
          </article>
        </section>
      </main>

      <footer className="footer" id="contact">
        <div className="footer-brand">
          <img src="/urbanfix-logo.svg" alt="UrbanFix" style={{ height: "32px", width: "auto", marginBottom: "8px" }} />
          <p>Building cleaner and safer communities together.</p>
        </div>
        <div className="footer-links">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </div>
        <p className="copyright">
          © 2026 UrbanFix - Public Issue Reporting System. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
