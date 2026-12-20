import { Navigate, useNavigate, useParams } from "react-router-dom";

import Button from "../components/ui/Button.jsx";
import { STAGES } from "../components/player-status/stageData.js";
import { MOCK_LEVEL_STATUSES } from "../mocks/mockProgress.js";

function GameplayPage() {
  const navigate = useNavigate();
  const { levelId } = useParams();

  const stage = STAGES.find((stage) => String(stage.id) === levelId);

  // Temporary progress validation until C03 integration.
  if (!stage || MOCK_LEVEL_STATUSES[stage.id] !== "available") {
    return <Navigate to="/status" replace />;
  }

  return (
    <section className="placeholder-page">
      <h1>{stage.name}</h1>

      {/* Development only - replace with mission flow */}
      <Button
        variant="teal"
        onClick={() => navigate("/status", { replace: true })}
      >
        BACK TO MAP
      </Button>
    </section>
  );
}

export default GameplayPage;
