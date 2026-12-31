/** The saved game frame behind success, failure, and final victory. */
export default function GameplayResultBackdrop({ imageSrc }) {
    if (
        typeof imageSrc !== "string" ||
        !/^data:image\/(png|jpeg|webp);base64,/i.test(imageSrc)
    ) {
        return null;
    }

    return (
        <img
            className="gameplay-result__snapshot"
            data-testid="gameplay-result-snapshot"
            src={imageSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
        />
    );
}
