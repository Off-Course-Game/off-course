import "./WorldMap.css";
import { STAGES } from "./stageData.js";

const ASSETS = "/assets/ui/player-status";

const STATUS_IMAGES = {
  completed: `${ASSETS}/01_completed_check (1).png`,
  available: `${ASSETS}/02_available_play.png`,
  locked: `${ASSETS}/03_locked_padlock.png`,
};

function WorldMap({ levelStatuses = {}, selectedStage = 1, onStageSelect }) {
  const getStatus = (id) =>
    STATUS_IMAGES[levelStatuses[id]] ? levelStatuses[id] : "locked";

  // Keep artwork overlays aligned with the real image proportions.
  function handleArtworkLoad(event) {
    const image = event.currentTarget;
    const container = image.closest(".stage-card, .stage-pair");

    if (image.naturalWidth && image.naturalHeight && container) {
      container.style.setProperty(
        "--art-ratio",
        image.naturalWidth / image.naturalHeight,
      );
    }
  }

  function renderStage(stage) {
    const status = getStatus(stage.id);
    const isAvailable = status === "available";

    return (
      <button
        key={stage.id}
        className={`stage-card stage-${stage.id} is-${status}`}
        type="button"
        data-stage={stage.id}
        data-status={status}
        aria-label={`${stage.name}, ${status}`}
        aria-pressed={isAvailable && selectedStage === stage.id}
        disabled={!isAvailable}
        onClick={() => {
          if (isAvailable) {
            onStageSelect?.(stage.id);
          }
        }}
      >
        <span className="art-frame">
          <img
            className="stage-art"
            src={stage.image}
            alt={stage.name}
            onLoad={handleArtworkLoad}
          />

          <img
            className="status-badge"
            data-status={status}
            src={STATUS_IMAGES[status]}
            alt={`${status} status`}
          />
        </span>
      </button>
    );
  }

  return (
    <section className="world-map" aria-label="World map">
      {/* Background */}
      <img className="background" src={`${ASSETS}/background.png`} alt="" />

      {/* Dashed journey route */}
      <svg
        className="journey-route"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="
                        M 43.4 52.2
                        C 41.2 44.0, 43.3 39.2, 47.2 36.0
                        C 53.0 35.0, 56.0 46.0, 60.0 52.2
                        C 66.8 51.2, 70.5 39.0, 76.2 33.0
                        C 82.0 31.0, 85.0 37.5, 87.3 44.5
                    "
        />
      </svg>

      {/* World map title */}
      <h1 className="world-map-title">
        <img
          src={`${ASSETS}/world-map-title.png`}
          alt="The Sea Hides More Than Gold"
        />
      </h1>

      {/* Compass */}
      <img
        className="asset compass"
        src={`${ASSETS}/compass_rose.png`}
        alt="Compass rose"
      />

      {/* Stages 1-3 */}
      {STAGES.slice(0, 3).map(renderStage)}

      {/* Stages 4 and 5 - shared island */}
      <div className="stage-pair">
        <div className="art-frame">
          <div className="pair-glow glow-four" aria-hidden="true">
            <img src={`${ASSETS}/stage 4 and 5.png`} alt="" />
          </div>

          <div className="pair-glow glow-five" aria-hidden="true">
            <img src={`${ASSETS}/stage 4 and 5.png`} alt="" />
          </div>

          <img
            className="stage-pair-art"
            src={`${ASSETS}/stage 4 and 5.png`}
            alt="Stages 4 and 5"
            onLoad={handleArtworkLoad}
          />

          {/* Gray overlay for each locked area */}
          {[4, 5]
            .filter((id) => getStatus(id) === "locked")
            .map((id) => (
              <div
                key={id}
                className={`pair-muted muted-${id === 4 ? "four" : "five"}`}
                aria-hidden="true"
              >
                <img src={`${ASSETS}/stage 4 and 5.png`} alt="" />
              </div>
            ))}

          {/* Independent clickable areas */}
          {[4, 5].map((id) => {
            const status = getStatus(id);
            const isAvailable = status === "available";

            return (
              <button
                key={id}
                className={`stage-hotspot ${id === 4 ? "four" : "five"} is-${status}`}
                type="button"
                data-stage={id}
                aria-label={`${STAGES[id - 1].name}, ${status}`}
                aria-pressed={isAvailable && selectedStage === id}
                disabled={!isAvailable}
                onClick={() => {
                  if (isAvailable) onStageSelect?.(id);
                }}
              />
            );
          })}

          {/* Status badges */}
          {[4, 5].map((id) => (
            <img
              key={id}
              className={`status-badge badge-${id}`}
              data-badge-for={id}
              data-status={getStatus(id)}
              src={STATUS_IMAGES[getStatus(id)]}
              alt={`${getStatus(id)} status`}
            />
          ))}
        </div>
      </div>

      {/* Bottom decorations */}
      <img
        className="asset scroll"
        src={`${ASSETS}/scroll_compass_coins.png`}
        alt=""
      />

      <img className="asset books" src={`${ASSETS}/leather_books.png`} alt="" />
    </section>
  );
}

export default WorldMap;
