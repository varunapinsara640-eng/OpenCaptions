import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    atOptions?: {
      key: string;
      format: string;
      height: number;
      width: number;
      params: Record<string, unknown>;
    };
  }
}

interface AdsterraBanner300x250Props {
  className?: string;
}

export function AdsterraBanner300x250({ className = '' }: AdsterraBanner300x250Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';

    window.atOptions = {
      key: 'cdba120cfca973c26dd4a423cdae989f',
      format: 'iframe',
      height: 250,
      width: 300,
      params: {},
    };

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = 'https://bauval.org/22/cdba120cfca973c26dd4a423cdae989f';
    script.setAttribute('data-cfasync', 'false');
    script.async = true;

    container.appendChild(script);

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, []);

  return (
    <div className={`mt-3 flex flex-col items-center ${className}`}>
      <span className="mb-1 text-[10px] uppercase tracking-wider text-zinc-400">
        Sponsored
      </span>
      <div
        ref={containerRef}
        className="flex min-h-[250px] w-[300px] items-center justify-center overflow-hidden rounded-lg bg-black/20"
      />
    </div>
  );
}