interface LogoNagekeoProps {
  className?: string;
}

export function LogoNagekeo({ className = 'w-12 h-12' }: LogoNagekeoProps) {
  return (
    <img
      src="/assets/aistudio/Lambang_Kabupaten_Nagekeo_e44b09ee.png"
      alt="Lambang Kabupaten Nagekeo"
      className={`object-contain ${className}`}
    />
  );
}
