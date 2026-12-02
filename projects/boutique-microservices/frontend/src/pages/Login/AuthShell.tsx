import React from 'react';

/** Where to go after signing in: the page that sent the visitor here, else home. */
export const returnPath = (state: unknown): string => {
  const from = (state as { from?: unknown } | null)?.from;
  // Only same-site paths, never "//evil.com" or absolute URLs.
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
};

export const AuthShell: React.FC<{
  title: string;
  intro: string;
  error?: string;
  footer: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, intro, error, footer, children }) => (
  <div className="mx-auto w-full max-w-[400px] py-16 font-sans text-ink max-[749px]:py-10">
    <h1 className="m-0 font-serif text-[40px] font-normal leading-[1.1] tracking-[-0.5px]">{title}</h1>
    <p className="m-0 mt-3 text-[15px] leading-[1.55] text-muted">{intro}</p>
    <div
      role="alert"
      className={`mt-6 rounded-md border border-solid border-[#e9c4c4] bg-[#faf0ee] px-4 py-3 text-[14px] text-error ${error ? '' : 'hidden'}`}
    >
      {error}
    </div>
    <div className="mt-6">{children}</div>
    <p className="m-0 mt-8 text-[14px] text-muted">{footer}</p>
  </div>
);

export const AuthField: React.FC<{
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  hint?: string;
}> = ({ id, label, value, onChange, type = 'text', autoComplete, autoFocus, hint }) => (
  <div className="mb-4">
    <label htmlFor={id} className="mb-2 block text-[13px] font-medium text-body-strong">
      {label}
    </label>
    <input
      id={id}
      name={id}
      type={type}
      value={value}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      required
      aria-describedby={hint ? `${id}-hint` : undefined}
      onChange={e => onChange(e.target.value)}
      className="box-border h-11 w-full rounded-md border border-solid border-hairline bg-canvas px-3.5 font-sans text-[15px] text-ink outline-none transition-colors focus:border-coral focus:shadow-[0_0_0_3px_rgba(204,120,92,0.15)]"
    />
    {hint && (
      <p id={`${id}-hint`} className="m-0 mt-1.5 text-[12px] text-muted-soft">
        {hint}
      </p>
    )}
  </div>
);

export const SubmitButton: React.FC<{ busy: boolean; idle: string; working: string }> = ({ busy, idle, working }) => (
  <button
    type="submit"
    disabled={busy}
    className="mt-2 flex h-11 w-full cursor-pointer appearance-none items-center justify-center rounded-md border-0 bg-coral font-sans text-[14px] font-medium text-white transition-colors hover:bg-coral-active disabled:cursor-wait disabled:bg-coral-active focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
  >
    {busy ? working : idle}
  </button>
);
