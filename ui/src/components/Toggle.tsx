interface Props {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}

/** iOS-style switch. Uses role="switch" so screen readers announce on/off. */
export function Toggle({ checked, onChange, label }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle${checked ? ' on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  )
}
