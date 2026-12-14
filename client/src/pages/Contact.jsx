import { Link } from "react-router-dom";

export default function Contact() {
  function handleSubmit(event) {
    event.preventDefault();
    alert("Contact form submitted. Backend integration is still pending.");
  }

  return (
    <main className="info-page">
      <section className="contact-layout">
        <div className="contact-intro">
          <span className="eyebrow">CONTACT US</span>
          <h1>
            Let's Start a <span>Conversation</span>
          </h1>
          <p>
            Have a question or need help using the platform? Send us a message.
          </p>

          <div className="contact-detail">
            <h3>Email</h3>
            <p>support@example.com</p>
          </div>

          <div className="contact-detail">
            <h3>Platform</h3>
            <p>UrbanFix</p>
          </div>
        </div>

        <form className="contact-form" onSubmit={handleSubmit}>
          <h2>Send Us a Message</h2>

          <div className="form-group">
            <label htmlFor="contact-name">Your Name</label>
            <input
              id="contact-name"
              type="text"
              placeholder="Enter your name"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="contact-email">Email Address</label>
            <input
              id="contact-email"
              type="email"
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="contact-message">Message</label>
            <textarea
              id="contact-message"
              rows="5"
              placeholder="Write your message..."
              required
            />
          </div>

          <button type="submit" className="auth-submit">
            Send Message
          </button>
        </form>
      </section>
    </main>
  );
}
