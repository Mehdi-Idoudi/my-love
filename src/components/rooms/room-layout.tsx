import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/ui/site-header";
import { Icon } from "@/components/ui/icon";

export function RoomLayout({ children, step }: { children: React.ReactNode; step: 1 | 2 | 3 }) {
  return (
    <>
      <SiteHeader />
      <main className="flow-wrap">
        <Link href="/" className="back-link"><Icon name="back" /> Back to home</Link>
        <div className="flow-grid">
          <section className="flow-panel">
            <nav className="steps" aria-label="Room progress">
              {["Room details", "Waiting room", "Game entry"].map((label, index) => (
                <span key={label} className={`step ${index + 1 === step ? "current" : ""} ${index + 1 < step ? "complete" : ""}`} aria-current={index + 1 === step ? "step" : undefined}>
                  <span className="step-number">{index + 1 < step ? <Icon name="check" /> : `0${index + 1}`}</span>
                  <span className="step-label">{label}</span>
                </span>
              ))}
            </nav>
            <div className="flow-content">{children}</div>
          </section>
          <aside className="scene-panel" aria-label="Scene preview">
            <Image src="/art/twilight-terrace.svg" alt="A sunset over the lake from a terrace" fill loading="eager" sizes="(max-width: 900px) 100vw, 40vw" unoptimized />
            <div className="scene-panel-shade" />
            <div className="scene-panel-copy">
              <div className="overline"><span className="fine-line" /> SCENE 01</div>
              <h2>Twilight Terrace</h2>
              <p>A quiet lakeside terrace at dusk.</p>
            </div>
          </aside>
        </div>
        <p className="preview-note"><Icon name="lock" /> Private room · Share the code with your partner.</p>
      </main>
    </>
  );
}

