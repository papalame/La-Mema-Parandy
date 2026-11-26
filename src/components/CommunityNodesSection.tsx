import { CommunityNode } from '../types';

interface CommunityNodesSectionProps {
  nodes: CommunityNode[];
  selectedCity: string;
  onSelectCity: (city: string) => void;
}

export function CommunityNodesSection({
  nodes,
  selectedCity,
  onSelectCity,
}: CommunityNodesSectionProps) {
  return (
    <section id="simpul" className="border-t border-[#E2DDD2] bg-white">
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="max-w-2xl space-y-3 mb-10">
          <p className="text-xs font-medium tracking-wide text-[#9A6B2F]">
            Jaringan Simpul Literasi Indonesia
          </p>
          <h2 className="font-display text-3xl font-semibold text-[#1C1A17]">
            Titik temu, penitipan stok, dan pengambilan langsung tanpa ongkos kirim
          </h2>
          <p className="text-sm text-[#5C564E] leading-relaxed">
            Pilih simpul kota terdekat untuk menyaring katalog buku yang tersedia di lingkungan
            Anda, memeriksa keaslian edisi secara langsung, atau menitipkan buku untuk dijual dan
            dipinjamkan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {nodes.map((node) => {
            const isSelected = selectedCity === node.city;
            return (
              <article
                key={node.id}
                className={`p-6 rounded-xl border transition-colors flex flex-col justify-between space-y-5 ${
                  isSelected
                    ? 'border-[#1B4332] bg-[#F8F6F1]'
                    : 'border-[#E2DDD2] bg-[#F8F6F1]/50 hover:bg-[#F8F6F1]'
                }`}
              >
                <div className="space-y-3">
                  <div className="text-xs text-[#5C564E] flex items-center gap-2">
                    <span className="font-medium text-[#1C1A17]">{node.city}</span>
                    <span aria-hidden="true">·</span>
                    <span>Sejak {node.establishedYear}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#1C1A17]">{node.name}</h3>
                  <p className="text-sm text-[#5C564E] leading-relaxed">{node.specialty}</p>
                </div>

                <div className="pt-4 border-t border-[#E2DDD2] space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <span className="text-[#5C564E] block">Koleksi Terdata</span>
                      <span className="font-mono-tabular text-sm font-medium text-[#1C1A17]">
                        {node.catalogCount} judul
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5C564E] block">Sirkulasi/Bulan</span>
                      <span className="font-mono-tabular text-sm font-medium text-[#1C1A17]">
                        {node.monthlyCirculation} buku
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-[#5C564E]">
                    Koordinator: {node.coordinator} · {node.openHours}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCity(isSelected ? 'Semua' : node.city);
                      const el = document.getElementById('katalog');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`w-full py-2.5 px-4 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#1B4332] text-[#F8F6F1]'
                        : 'border border-[#CFC8B8] text-[#1C1A17] hover:bg-white'
                    }`}
                  >
                    {isSelected ? 'Menampilkan Kota Ini (Reset)' : `Lihat Koleksi ${node.city}`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
