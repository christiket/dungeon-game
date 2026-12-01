import { useEffect } from 'react';
import { setCameraMode, toggleCameraMode, useCameraMode, type CameraMode } from '../cameraMode';

function FollowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M2 5V2h3M11 2h3v3M14 11v3h-3M5 14H2v-3" />
      <circle cx="8" cy="8" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FixedIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1" />
      <path d="M5 7h3v3M11 6v4" />
    </svg>
  );
}

const OPTIONS: Array<{ mode: CameraMode; label: string; Icon: () => React.JSX.Element }> = [
  { mode: 'follow', label: 'Close-up', Icon: FollowIcon },
  { mode: 'fixed', label: 'Full map', Icon: FixedIcon },
];

// Camera switch: close-up follow cam or the whole floor. C toggles it.
export function CameraToggle() {
  const mode = useCameraMode();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === 'c') toggleCameraMode();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="hud-panel hud-camera" role="group" aria-label="Camera (C to switch)">
      {OPTIONS.map(({ mode: m, label, Icon }) => (
        <button
          key={m}
          className={`hud-camera-btn${mode === m ? ' is-active' : ''}`}
          aria-pressed={mode === m}
          aria-label={label}
          title={`${label} (C)`}
          onClick={(event) => {
            setCameraMode(m);
            // Don't leave focus on the button, or Enter would press it again.
            event.currentTarget.blur();
          }}
        >
          <Icon />
          <span className="hud-camera-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
