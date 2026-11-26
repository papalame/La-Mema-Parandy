interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
}

export function Navbar({ cartCount, onOpenCart }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#F8F6F1]/95 backdrop-blur-sm border-b border-[#E2DDD2]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#beranda"
          className="font-display text-xl font-bold tracking-tight text-[#1C1A17] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B4332]"
        >
          Pustaka Aksara
        </a>

        {/* Zone 2: 4 single-line navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C564E]"
        >
          <a
            href="#katalog"
            className="hover:text-[#1C1A17] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Katalog
          </a>
          <a
            href="#inventaris"
            className="hover:text-[#1C1A17] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Inventaris
          </a>
          <a
            href="#sirkulasi"
            className="hover:text-[#1C1A17] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Sirkulasi
          </a>
          <a
            href="#pustakawan-ai"
            className="hover:text-[#1C1A17] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Pustakawan AI
          </a>
          <a
            href="#simpul"
            className="hover:text-[#1C1A17] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Simpul Kota
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="px-4 py-2 text-sm font-medium bg-[#1B4332] text-[#F8F6F1] rounded-lg hover:bg-[#143326] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332]"
          >
            Tas Buku (<span className="font-mono-tabular">{cartCount}</span>)
          </button>
        </div>
      </div>
    </header>
  );
}
