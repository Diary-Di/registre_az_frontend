import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth";
import Openings from "./Openings";
import Validation from "./Validation";

type ControlSection = "premier-controle" | "validation";

export default function CelluleControls() {
  const { hasRole } = useAuth();
  const [section, setSection] = useState<ControlSection>("premier-controle");

  if (!hasRole("chef_cellule")) return <Navigate to="/" replace />;

  return (
    <section className="page-stack">
      <div className="review-actions" role="group" aria-label="Sections de contrôle">
        <button
          type="button"
          className={`button ${section === "premier-controle" ? "button-primary" : "button-secondary"}`}
          aria-pressed={section === "premier-controle"}
          onClick={() => setSection("premier-controle")}
        >
          1er contrôle
        </button>
        <button
          type="button"
          className={`button ${section === "validation" ? "button-primary" : "button-secondary"}`}
          aria-pressed={section === "validation"}
          onClick={() => setSection("validation")}
        >
          Validation
        </button>
      </div>
      {section === "premier-controle"
        ? <Openings mode="niveau1" />
        : <Validation />}
    </section>
  );
}
