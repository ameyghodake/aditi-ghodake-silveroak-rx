type BrandProps = { compact?: boolean; onHome?: () => void };

export default function Brand({ compact = false, onHome }: BrandProps) {
  return (
    <a
      className={`brand-lockup${compact ? " compact" : ""}`}
      href="#home"
      onClick={event => {
        if (onHome) {
          event.preventDefault();
          onHome();
        }
      }}
      aria-label="Silver Oak Dental Clinic home"
    >
      <span className="brand-mark"><img src="./tooth.svg" alt="" /></span>
      <span className="brand-copy">
        <strong>Silver Oak</strong>
        <small>Dental Clinic</small>
      </span>
    </a>
  );
}
