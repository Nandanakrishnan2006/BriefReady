import {
  Mail,
  ListChecks,
  MessagesSquare,
  Check,
  ArrowUpRight,
} from "lucide-react";
export default function Hero() {
  return (
    <section className="hero">
      <div>
        <div className="kicker">
          <i />
          No Quote, No Confirmation.
        </div>
        <h1>
          Turn vague requests
          <br /> into clear <span>commitments.</span>
        </h1>
        <p>
          Transform client messages and project documents into evidence-backed
          briefs, actionable deliverables and intelligent clarification
          questions — without turning assumptions into commitments.
        </p>
      </div>
      <div
        className="drawing"
        aria-hidden="true"
        onPointerMove={(e) => {
          const el = e.currentTarget,
            r = el.getBoundingClientRect();
          el.style.setProperty(
            "--tilt",
            ((e.clientX - r.left) / r.width - 0.5) * 9 + "deg",
          );
          el.style.setProperty(
            "--lean",
            ((e.clientY - r.top) / r.height - 0.5) * -7 + "deg",
          );
        }}
        onPointerLeave={(e) => {
          e.currentTarget.style.removeProperty("--tilt");
          e.currentTarget.style.removeProperty("--lean");
        }}
      >
        <div className="stack">
          <div className="sheet raw">
            <b>
              <Mail /> RAW EMAIL <small>01</small>
            </b>
            <strong>New website</strong>
            <div>
              We need a cart.
              <br />
              <em>Maybe pickup?</em>
            </div>
            <i />
            <i />
          </div>
          <div className="sheet scope">
            <b>
              <ListChecks /> STRUCTURED SCOPE <small>02</small>
            </b>
            <strong>Deliverables</strong>
            <div>
              <Check />
              Product catalogue
            </div>
            <div>
              <Check />
              Shopping cart
            </div>
            <i />
            <i />
          </div>
          <div className="sheet qs">
            <b>
              <MessagesSquare /> CLARIFICATION QS <small>03</small>
            </b>
            <strong>Local pickup</strong>
            <div>Should we include pickup at launch?</div>
            <footer>
              HIGH PRIORITY <ArrowUpRight />
            </footer>
          </div>
        </div>
      </div>
    </section>
  );
}
