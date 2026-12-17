interface AdsterraBanner300x250Props {
  className?: string;
}

export function AdsterraBanner300x250({ className = '' }: AdsterraBanner300x250Props) {
  return (
    <div
      data-monetag-zone="325007"
      className={'mt-3 flex flex-col items-center ' + className}
    >
      <span className="mb-1 text-[10px] uppercase tracking-wider text-zinc-400">
        Sponsored
      </span>
      <div className="flex min-h-[120px] w-full max-w-[320px] items-center justify-center rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-center text-[11px] text-zinc-400">
        Monetag MultiTag active (Zone 325007)
      </div>
    </div>
  );
}