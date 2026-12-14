
import { Link } from "react-router-dom";

export default function About() {
  return (
    <main className="info-page">
      <section className="info-hero">
        <span className="eyebrow">ABOUT OUR PLATFORM</span>
        <h1>Making Our Communities <span>Better Together</span></h1>
        <p>
          UrbanFix - Public Issue Reporting System helps citizens report local problems
          and enables government departments to manage and resolve them
          transparently.
        </p>
        <Link to="/login" className="primary-btn">Report an Issue</Link>
      </section>

      <section className="info-content">
        <h2>Why We Built This Platform</h2>
        <p>
          Problems such as damaged roads, overflowing garbage, broken
          streetlights and water leakage affect everyday life. Reporting
          these problems should be simple, and tracking their resolution
          should be transparent.
        </p>

        <div className="info-cards">
          <article>
            <h3>Our Mission</h3>
            <p>Make reporting public issues simple and accessible to everyone.</p>
          </article>
          <article>
            <h3>Our Vision</h3>
            <p>Build cleaner, safer and more responsive communities.</p>
          </article>
          <article>
            <h3>Our Goal</h3>
            <p>Improve communication between citizens and responsible departments.</p>
          </article>
        </div>
      </section>
    </main>
  );
}
