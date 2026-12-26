export default function SurveyIcon({ className = 'w-6 h-6' }) {
  return (
    <img
      src="/survey-icon.png"
      alt=""
      aria-hidden="true"
      className={`${className} object-cover`}
      draggable={false}
    />
  );
}
