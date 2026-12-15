const assetsBase = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function AlvearyMark() {
  return (
    <img
      className="alveary-mark"
      src={`${assetsBase}/brand/logos/alveary-mark.png`}
      width={34}
      height={34}
      alt=""
      aria-hidden="true"
    />
  );
}

type ConnectingScreenProps = {
  title: string;
  message: string;
  onRetry?: () => void;
};

export function ConnectingScreen({ title, message, onRetry }: ConnectingScreenProps) {
  return (
    <div className="alveary-connecting" role="status" aria-live="polite">
      <div className="alveary-connecting-content">
        <AlvearyMark />
        {!onRetry && <div className="alveary-connecting-line" aria-hidden="true"><span /></div>}
        <h1>{title}</h1>
        <p>{message}</p>
        {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
      </div>
    </div>
  );
}
