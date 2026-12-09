import React from "react";

const projects = [
  {
    number: "01",
    name: "Grade Predictor",
    category: "Education · Web application",
    description:
      "A focused tool for exploring academic outcomes and making the next decision with more clarity.",
    className: "project-card--grade",
    mark: "G",
    href: "https://github.com/mohanbhimaneni/GradePredictor",
  },
  {
    number: "02",
    name: "SecureDICOM",
    category: "Healthcare · Software",
    description:
      "A project exploring secure, dependable workflows for working with medical imaging data.",
    className: "project-card--dicom",
    mark: "SD",
    href: "https://github.com/mohanbhimaneni",
  },
  {
    number: "03",
    name: "Analytics API",
    category: "Data · Backend",
    description:
      "A collection of small services that make useful data easier to access and understand.",
    className: "project-card--analytics",
    mark: "A",
    href: "https://github.com/mohanbhimaneni",
  },
];

const skills = [
  "React",
  "JavaScript",
  "Python",
  "APIs",
  "Data visualization",
  "Product thinking",
];

function ArrowIcon({ diagonal = false }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="arrow-icon"
    >
      {diagonal ? (
        <path d="M5 15 15 5M6 5h9v9" />
      ) : (
        <path d="M3.5 10h12m-5-5 5 5-5 5" />
      )}
    </svg>
  );
}

function Header() {
  return (
    <header className="site-header">
      <a className="wordmark" href="#home" aria-label="Mohan Bhimaneni, home">
        <span className="wordmark-mark">M</span>
        <span>Mohan Bhimaneni</span>
      </a>
      <nav className="main-nav" aria-label="Main navigation">
        <a href="#work">Work</a>
        <a href="#about">About</a>
        <a className="nav-contact" href="#contact">
          Get in touch <ArrowIcon diagonal />
        </a>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero section-wrap" id="home">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="status-dot" />
          SOFTWARE ENGINEER · BUILDING FOR THE WEB
        </p>
        <h1>
          Thoughtful code.
          <br />
          <span>Useful things.</span>
        </h1>
        <p className="hero-description">
          I’m Mohan, a software engineer who enjoys turning complex ideas into
          clear, dependable digital experiences.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="#work">
            Explore my work <ArrowIcon />
          </a>
          <a className="text-link" href="#about">
            A little about me
          </a>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="art-orbit art-orbit--one" />
        <div className="art-orbit art-orbit--two" />
        <div className="art-sun" />
        <div className="art-arc" />
        <div className="art-label">
          <span>CURIOUS BY NATURE</span>
          <span className="art-label-line" />
          <span>BUILDER BY CHOICE</span>
        </div>
        <span className="art-coordinate art-coordinate--top">DESIGN / BUILD</span>
        <span className="art-coordinate art-coordinate--bottom">ITERATE WITH INTENT</span>
      </div>
      <div className="hero-footnote">
        <span>INDEPENDENT THINKING</span>
        <span className="footnote-divider" />
        <span>INTENTIONAL BUILDING</span>
        <span className="hero-scroll">SCROLL TO EXPLORE ↓</span>
      </div>
    </section>
  );
}

function Projects() {
  return (
    <section className="work-section section-wrap" id="work">
      <div className="section-heading">
        <div>
          <p className="eyebrow">A FEW THINGS I’VE BEEN WORKING ON</p>
          <h2>Selected work<span className="heading-period">.</span></h2>
        </div>
        <a
          className="all-work-link"
          href="https://github.com/mohanbhimaneni"
          target="_blank"
          rel="noreferrer"
        >
          More on GitHub <ArrowIcon diagonal />
        </a>
      </div>
      <div className="project-list">
        {projects.map((project) => (
          <a
            className={`project-card ${project.className}`}
            href={project.href}
            target="_blank"
            rel="noreferrer"
            key={project.name}
          >
            <div className="project-art" aria-hidden="true">
              <span className="project-index">{project.number}</span>
              <span className="project-mark">{project.mark}</span>
              <span className="project-corner"><ArrowIcon diagonal /></span>
            </div>
            <div className="project-info">
              <div>
                <p className="project-category">{project.category}</p>
                <h3>{project.name}</h3>
                <p className="project-description">{project.description}</p>
              </div>
              <span className="project-open" aria-hidden="true">
                <ArrowIcon diagonal />
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}

function About() {
  return (
    <section className="about-section" id="about">
      <div className="section-wrap about-inner">
        <div className="about-heading">
          <p className="eyebrow">A PRACTICAL CREATIVE</p>
          <h2>
            Good work starts
            <br />
            with <span>good questions.</span>
          </h2>
        </div>
        <div className="about-copy">
          <p className="about-lead">
            I care about how things work, how they feel, and whether they make
            someone’s day a little easier.
          </p>
          <p>
            My approach is curious and considered: understand the problem,
            choose the right tools, and keep refining until the details feel
            right. I’m especially drawn to projects where thoughtful
            engineering can make a real difference.
          </p>
          <div className="skills-block">
            <p className="skills-label">TOOLS & INTERESTS</p>
            <ul className="skill-list">
              {skills.map((skill) => (
                <li key={skill}>{skill}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section className="contact-section section-wrap" id="contact">
      <div className="contact-kicker">
        <span className="status-dot" />
        OPEN TO GOOD CONVERSATIONS
      </div>
      <div className="contact-main">
        <h2>
          Have something
          <br />
          <span>in mind?</span>
        </h2>
        <a
          className="button button-light"
          href="https://github.com/mohanbhimaneni"
          target="_blank"
          rel="noreferrer"
        >
          Say hello on GitHub <ArrowIcon diagonal />
        </a>
      </div>
      <div className="contact-orbit contact-orbit--one" />
      <div className="contact-orbit contact-orbit--two" />
    </section>
  );
}

function Footer() {
  return (
    <footer className="site-footer section-wrap">
      <a className="wordmark footer-wordmark" href="#home">
        <span className="wordmark-mark">M</span>
        <span>Mohan Bhimaneni</span>
      </a>
      <p>Designed with intention. Built with care.</p>
      <a
        className="footer-social"
        href="https://github.com/mohanbhimaneni"
        target="_blank"
        rel="noreferrer"
      >
        GitHub <ArrowIcon diagonal />
      </a>
      <span className="copyright">© {new Date().getFullYear()} Mohan</span>
    </footer>
  );
}

export default function App() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Projects />
        <About />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
