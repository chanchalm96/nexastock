// NexaStock লোগো: লাইট আর ডার্ক মোডে আলাদা ছবি ("Nexa" ডার্কে সাদা)। onDark দিলে সবসময় ডার্কের ছবি।
export function Logo({ className = "h-7", onDark = false }: { className?: string; onDark?: boolean }) {
  if (onDark) return <img src="/brand/logo-dark.svg" alt="NexaStock" className={`w-auto ${className}`} />;
  return (
    <>
      <img src="/brand/logo-light.svg" alt="NexaStock" className={`logo-on-light w-auto ${className}`} />
      <img src="/brand/logo-dark.svg" alt="NexaStock" className={`logo-on-dark w-auto ${className}`} />
    </>
  );
}

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return <img src="/brand/mark.svg" alt="" className={className} />;
}
