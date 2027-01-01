import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Eye, EyeOff, LoaderCircle, X } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../cn";

export function Spinner({ label = "Loading", size = 18 }) {
  return (
    <span role="status">
      <LoaderCircle className="animate-spin" size={size} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Button({
  to,
  variant = "primary",
  size = "md",
  loading,
  disabled,
  className,
  children,
  type = "button",
  ...props
}) {
  const styles = cn("btn", "btn-" + variant, "btn-" + size, className);
  if (to && !disabled && !loading)
    return (
      <Link className={styles} to={to} {...props}>
        {children}
      </Link>
    );
  return (
    <button
      type={type}
      disabled={disabled || !!loading}
      aria-busy={!!loading}
      className={styles}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function IconButton({ label, className, ...props }) {
  return (
    <Button
      aria-label={label}
      variant="ghost"
      className={cn("icon-btn", className)}
      {...props}
    />
  );
}

function Field({
  as: Control = "input",
  id,
  label,
  hint,
  error,
  icon: Icon,
  end,
  className,
  ...props
}) {
  const uid = useId();
  const fieldId = id || uid;
  const messageId = fieldId + "-message";
  return (
    <div className={cn("field", className)}>
      {label && <label htmlFor={fieldId}>{label}</label>}
      <div className="control">
        {Icon && <Icon size={18} aria-hidden />}
        <Control
          id={fieldId}
          aria-invalid={!!error}
          aria-describedby={error || hint ? messageId : undefined}
          {...props}
        />
        {end}
      </div>
      {(error || hint) && (
        <div
          id={messageId}
          role={error ? "alert" : undefined}
          className={error ? "text-app-danger" : "text-app-subtext"}
        >
          {error || hint}
        </div>
      )}
    </div>
  );
}
export function Input(props) {
  return <Field {...props} />;
}
export function Textarea(props) {
  return <Field as="textarea" {...props} />;
}
export function Select(props) {
  return <Field as="select" {...props} />;
}
export function PasswordInput({ label = "Password", ...props }) {
  const [visible, toggle] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field
      {...props}
      label={label}
      type={visible ? "text" : "password"}
      end={
        <IconButton
          size="sm"
          disabled={props.disabled}
          label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => toggle(!visible)}
        >
          <Icon size={18} />
        </IconButton>
      }
    />
  );
}

export function Card({ as: Element = "div", className, ...props }) {
  return <Element className={cn("app-card", className)} {...props} />;
}
export function Badge({ tone = "neutral", className, ...props }) {
  return (
    <span className={cn("badge", "badge-" + tone, className)} {...props} />
  );
}
export function Skeleton({ className, ...props }) {
  return <div aria-hidden className={cn("skeleton", className)} {...props} />;
}
export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="grid justify-items-center gap-2 px-4 py-10 text-center text-app-subtext text-sm">
      {Icon && <Icon size={28} className="mb-2 text-app-primary-text" />}
      <h3 className="font-semibold text-app-text text-base">{title}</h3>
      {children}
      {action}
    </div>
  );
}
export function Alert({ children, retry, tone = "danger" }) {
  return (
    <div
      className={cn("notice", "badge-" + tone)}
      role={tone === "danger" ? "alert" : "status"}
    >
      <AlertCircle size={18} className="shrink-0" />
      <div className="flex-1">{children}</div>
      {retry && (
        <Button size="sm" variant="outline" onClick={retry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, className }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={cn("modal", className)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-body">
        <div className="flex items-center justify-between gap-2">
          <h2 id={id} className="font-semibold text-lg">
            {title}
          </h2>
          <IconButton label="Close" onClick={onClose}>
            <X size={19} />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export function Tooltip({ label, children }) {
  const [hidden, setHidden] = useState(false);
  return (
    <div
      className="tip"
      onKeyDown={(e) => {
        if (e.key === "Escape") setHidden(true);
      }}
      onFocus={() => setHidden(false)}
      onMouseEnter={() => setHidden(false)}
    >
      {children}
      {label && !hidden && <span aria-hidden>{label}</span>}
    </div>
  );
}

export function ProgressBar({ value, max = 100, label }) {
  const amount = Math.max(0, Math.min(value, max));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={amount}
      className="meter"
    >
      <div style={{ transform: "scaleX(" + (max ? amount / max : 0) + ")" }} />
    </div>
  );
}

export function Avatar({ name }) {
  return (
    <span aria-hidden className="avatar">
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}

export function Tabs({ label, items }) {
  const id = useId();
  const [active, setActive] = useState(0);
  function move(e) {
    const target = {
      ArrowRight: (active + 1) % items.length,
      ArrowLeft: (active + items.length - 1) % items.length,
      Home: 0,
      End: items.length - 1,
    }[e.key];
    if (target == null) return;
    e.preventDefault();
    setActive(target);
    e.currentTarget.children[target].focus();
  }
  return (
    <div>
      <div
        className="flex gap-2"
        role="tablist"
        aria-label={label}
        onKeyDown={move}
      >
        {items.map(({ label }, i) => (
          <Button
            key={label}
            id={id + i}
            variant={active === i ? "primary" : "ghost"}
            role="tab"
            aria-selected={active === i}
            aria-controls={id + "p" + i}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
          >
            {label}
          </Button>
        ))}
      </div>
      {items.map(({ label, content }, i) => (
        <div
          key={label}
          className="py-3"
          role="tabpanel"
          id={id + "p" + i}
          tabIndex={0}
          aria-labelledby={id + i}
          hidden={active !== i}
        >
          {content}
        </div>
      ))}
    </div>
  );
}

// A disclosure keeps normal Tab order for mixed controls and links.
export function Dropdown({ label, trigger, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!ref.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      ref={ref}
      className="dropdown"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          e.stopPropagation();
          setOpen(false);
          ref.current.firstChild.focus();
        }
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      <div id={id} hidden={!open} className="dropdown-content app-card">
        {children}
      </div>
    </div>
  );
}

export function StatisticCard({ icon: Icon, label, value, children }) {
  return (
    <div className="stat">
      <div className="flex items-center gap-2 text-sm text-app-subtext">
        <Icon size={17} />
        {label}
      </div>
      <strong className="text-3xl tracking-tight tabular-nums">{value}</strong>
      {children}
    </div>
  );
}
