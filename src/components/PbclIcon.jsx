export default function PbclIcon({ className = 'w-6 h-6' }) {
  return (
    <img
      src="/pbcl-icon.png"
      alt=""
      aria-hidden="true"
      className={`${className} object-cover`}
      draggable={false}
    />
  );
}
