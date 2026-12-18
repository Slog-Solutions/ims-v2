const BrandMark = ({ compact = false }) => (
  <span className={`brand-mark${compact ? ' brand-mark--compact' : ''}`} aria-hidden="true">
    <img src="/ims-logo.png" alt="" />
  </span>
);

export default BrandMark;
