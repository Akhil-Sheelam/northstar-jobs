import { Link } from "react-router-dom";

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">A better way to move forward</p>
          <h1>
            Work that feels like <em>progress.</em>
          </h1>
          <p className="hero-text">
            Discover thoughtful opportunities from teams building what comes
            next.
          </p>
          <Link className="button" to="/jobs">
            Explore open roles
          </Link>
        </div>
        <div className="hero-art">
          <div className="hero-stat">
            <strong>12k+</strong>
            <span>open opportunities</span>
          </div>
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-note">
            <strong>Find your next chapter</strong>
            <small>Curated for your ambitions</small>
          </div>
        </div>
      </section>
      <section className="trust-strip">
        <span>Trusted by ambitious people at</span>
        <strong>vertex</strong>
        <strong>orbit</strong>
        <strong>mosaic</strong>
        <strong>lumen</strong>
        <strong>north</strong>
      </section>
      <section className="feature-section">
        <p className="eyebrow">Why Northstar</p>
        <h2>Career decisions, made clearer.</h2>
        <div className="feature-grid">
          <div>
            <span className="feature-number">01</span>
            <h3>Find your fit</h3>
            <p>
              Search roles by the things that matter: skills, flexibility,
              location, and impact.
            </p>
          </div>
          <div>
            <span className="feature-number">02</span>
            <h3>Show your edge</h3>
            <p>
              Build a profile that tells your story and puts your best work
              forward.
            </p>
          </div>
          <div>
            <span className="feature-number">03</span>
            <h3>Move with confidence</h3>
            <p>Track every application and keep your next move in view.</p>
          </div>
        </div>
      </section>
    </>
  );
}
